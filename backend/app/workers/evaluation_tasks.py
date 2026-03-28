"""
Celery task: run a single evaluation (model vs. attack).

Flow:
  1. Load evaluation + model + attack from DB (sync session)
  2. Route to ML executor (subprocess) or LLM executor (in-process)
  3. Save EvaluationResult
  4. Broadcast result worldwide via Redis pub/sub → WebSocket
  5. Trigger leaderboard recompute
"""
import uuid
from datetime import datetime, timezone

from celery import Task
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.evaluation import Evaluation
from app.models.evaluation_result import EvaluationResult
from app.models.model_submission import ModelSubmission
from app.models.attack import Attack
from app.models.user import User
from app.sandbox.executor import SandboxExecutor
from app.utils.broadcaster import publish_event
from app.workers.celery_app import celery_app


def _get_sync_session() -> Session:
    engine = create_engine(settings.sync_database_url)
    return Session(engine)


@celery_app.task(
    name="app.workers.evaluation_tasks.run_evaluation",
    bind=True,
    max_retries=1,
    default_retry_delay=60,
)
def run_evaluation(self: Task, evaluation_id: str) -> dict:
    db = _get_sync_session()
    try:
        ev = db.execute(select(Evaluation).where(Evaluation.id == uuid.UUID(evaluation_id))).scalar_one()
        model = db.execute(select(ModelSubmission).where(ModelSubmission.id == ev.model_id)).scalar_one()
        attack = db.execute(select(Attack).where(Attack.id == ev.attack_id)).scalar_one()
        submitter = db.execute(select(User).where(User.id == model.submitter_id)).scalar_one()

        ev.status = "running"
        ev.started_at = datetime.now(timezone.utc)
        db.commit()

        publish_event({
            "type": "evaluation_started",
            "data": {
                "evaluation_id": evaluation_id,
                "model_id": str(model.id),
                "model_name": model.name,
                "attack_slug": attack.slug,
                "attack_name": attack.name,
                "organization": submitter.organization,
            },
        })

        executor = SandboxExecutor()

        if model.framework == "api_endpoint":
            api_key = None
            if model.api_key_encrypted:
                from app.utils.security import decrypt_api_key
                api_key = decrypt_api_key(model.api_key_encrypted)
            raw = executor.run_llm_evaluation(
                attack_slug=attack.slug,
                endpoint=model.api_endpoint,
                api_key=api_key,
                parameters=ev.parameters,
                attack_script_path=attack.script_path if attack.implementation == "community_script" else None,
            )
        else:
            raw = executor.run_ml_evaluation(
                model_path=model.artifact_path,
                framework=model.framework,
                attack_slug=attack.slug,
                input_schema=model.input_schema,
                parameters=ev.parameters,
                attack_script_path=attack.script_path if attack.implementation == "community_script" else None,
            )

        result = EvaluationResult(
            evaluation_id=ev.id,
            raw_results=raw.get("raw_metrics", {}),
            robustness_score=raw["robustness_score"],
            clean_accuracy=raw.get("clean_accuracy"),
            attack_success_rate=raw["attack_success_rate"],
            perturbation_budget=raw.get("perturbation_budget"),
            sample_count=raw["sample_count"],
        )
        db.add(result)

        ev.status = "completed"
        ev.completed_at = datetime.now(timezone.utc)
        db.commit()

        # Broadcast worldwide — every connected browser sees this immediately
        publish_event({
            "type": "evaluation_completed",
            "data": {
                "evaluation_id": evaluation_id,
                "model_id": str(model.id),
                "model_name": model.name,
                "model_type": model.model_type,
                "attack_slug": attack.slug,
                "attack_name": attack.name,
                "attack_type": attack.attack_type,
                "robustness_score": float(raw["robustness_score"]),
                "attack_success_rate": float(raw["attack_success_rate"]),
                "clean_accuracy": raw.get("clean_accuracy"),
                "sample_count": raw["sample_count"],
                "organization": submitter.organization,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        })

        from app.workers.scoring_tasks import recompute_leaderboard
        recompute_leaderboard.delay()

        return {"status": "completed", "evaluation_id": evaluation_id}

    except Exception as exc:
        db.rollback()
        ev_q = db.execute(select(Evaluation).where(Evaluation.id == uuid.UUID(evaluation_id))).scalar_one_or_none()
        if ev_q:
            ev_q.status = "failed"
            ev_q.error_message = str(exc)[:1000]
            ev_q.completed_at = datetime.now(timezone.utc)
            db.commit()

        publish_event({
            "type": "evaluation_failed",
            "data": {"evaluation_id": evaluation_id, "error": str(exc)[:200]},
        })
        raise

    finally:
        db.close()
