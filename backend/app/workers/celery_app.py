from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "model_arena",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=[
        "app.workers.evaluation_tasks",
        "app.workers.scoring_tasks",
        "app.workers.autoresearch_tasks",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        # Leaderboard scores recomputed every night at 2am UTC
        "nightly-leaderboard-recompute": {
            "task": "app.workers.scoring_tasks.recompute_leaderboard",
            "schedule": crontab(hour=2, minute=0),
        },
        # ArXiv paper digest every Monday at 9am UTC.
        # Community reads it and decides what to implement via PRs.
        "weekly-paper-digest": {
            "task": "app.workers.autoresearch_tasks.weekly_paper_digest",
            "schedule": crontab(hour=9, minute=0, day_of_week=1),
        },
    },
)
