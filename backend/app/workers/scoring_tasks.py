"""
Celery task: recompute the full leaderboard and broadcast the update worldwide.
"""
from app.workers.celery_app import celery_app


@celery_app.task(
    name="app.workers.scoring_tasks.recompute_leaderboard",
    max_retries=2,
    default_retry_delay=30,
)
def recompute_leaderboard() -> dict:
    import asyncio
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    from app.config import settings
    from app.services.scoring_service import ScoringService
    from app.utils.broadcaster import publish_event

    async def _run():
        engine = create_async_engine(settings.database_url)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        async with factory() as session:
            svc = ScoringService(session)
            await svc.recompute_leaderboard()
            await session.commit()
            # Fetch top 10 for broadcast
            top = await svc.get_leaderboard(page=1, limit=10, model_type=None, attack_category=None)
        await engine.dispose()
        return top

    top = asyncio.run(_run())

    publish_event({
        "type": "leaderboard_updated",
        "data": {
            "top": [
                {
                    "rank": e.rank,
                    "model_name": e.model_name,
                    "model_type": e.model_type,
                    "organization": e.organization,
                    "overall_score": e.overall_score,
                }
                for e in top.items
            ]
        },
    })

    return {"status": "leaderboard_recomputed"}
