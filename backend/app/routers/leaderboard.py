import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.leaderboard import LeaderboardEntryOut, PlatformStats
from app.services.scoring_service import ScoringService
from app.utils.pagination import Page

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])


@router.get("", response_model=Page[LeaderboardEntryOut])
async def get_leaderboard(
    model_type: str | None = Query(None),
    attack_category: str | None = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    svc = ScoringService(db)
    return await svc.get_leaderboard(model_type=model_type, attack_category=attack_category, page=page, limit=limit)


@router.get("/stats", response_model=PlatformStats)
async def get_stats(db: AsyncSession = Depends(get_db)):
    svc = ScoringService(db)
    return await svc.get_platform_stats()


@router.get("/{model_id}", response_model=LeaderboardEntryOut)
async def get_model_leaderboard_entry(model_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    svc = ScoringService(db)
    entry = await svc.get_entry(model_id)
    if not entry:
        raise HTTPException(status_code=404, detail="No leaderboard entry for this model")
    return entry
