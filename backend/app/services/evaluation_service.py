import uuid

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.attack import Attack
from app.models.evaluation import Evaluation
from app.models.evaluation_result import EvaluationResult
from app.utils.pagination import Page


class EvaluationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_evaluations(
        self,
        model_id: uuid.UUID,
        attack_ids: list[uuid.UUID],
        parameters: dict,
        requested_by: uuid.UUID,
    ) -> list[Evaluation]:
        evaluations = []
        for attack_id in attack_ids:
            attack_result = await self.db.execute(select(Attack).where(Attack.id == attack_id))
            attack = attack_result.scalar_one_or_none()
            if not attack:
                raise HTTPException(status_code=404, detail=f"Attack {attack_id} not found")
            if attack.status != "approved":
                raise HTTPException(status_code=400, detail=f"Attack {attack_id} is not approved")

            ev = Evaluation(
                model_id=model_id,
                attack_id=attack_id,
                requested_by=requested_by,
                parameters={**attack.parameters, **parameters},
                status="queued",
            )
            self.db.add(ev)
            evaluations.append(ev)

        await self.db.flush()

        # Dispatch Celery tasks after flush so IDs exist
        from app.workers.celery_app import celery_app
        for ev in evaluations:
            task = celery_app.send_task("app.workers.evaluation_tasks.run_evaluation", args=[str(ev.id)])
            ev.celery_task_id = task.id

        return evaluations

    async def get_evaluation(self, evaluation_id: uuid.UUID) -> Evaluation | None:
        result = await self.db.execute(
            select(Evaluation).where(Evaluation.id == evaluation_id)
        )
        ev = result.scalar_one_or_none()
        if ev:
            # Eagerly load result
            await self.db.refresh(ev, ["result"])
        return ev

    async def list_evaluations(
        self,
        model_id: uuid.UUID | None = None,
        attack_id: uuid.UUID | None = None,
        status: str | None = None,
        owner_id: uuid.UUID | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> Page[Evaluation]:
        q = select(Evaluation)
        if model_id:
            q = q.where(Evaluation.model_id == model_id)
        if attack_id:
            q = q.where(Evaluation.attack_id == attack_id)
        if status:
            q = q.where(Evaluation.status == status)
        if owner_id:
            q = q.where(Evaluation.requested_by == owner_id)

        total_result = await self.db.execute(select(func.count()).select_from(q.subquery()))
        total = total_result.scalar_one()

        q = q.order_by(Evaluation.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await self.db.execute(q)
        items = list(result.scalars().all())
        return Page(items=items, total=total, page=page, limit=limit)
