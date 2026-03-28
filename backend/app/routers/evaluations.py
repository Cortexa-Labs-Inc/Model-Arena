import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.routers.auth import get_current_user
from app.schemas.evaluation import EvaluationCreate, EvaluationOut
from app.services.evaluation_service import EvaluationService
from app.utils.pagination import Page

router = APIRouter(prefix="/evaluations", tags=["evaluations"])


@router.post("", response_model=EvaluationOut, status_code=status.HTTP_201_CREATED)
async def create_evaluation(
    body: EvaluationCreate,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = EvaluationService(db)
    evals = await svc.create_evaluations(
        body.model_id, [body.attack_id], body.parameters, current_user.id
    )
    return evals[0]


@router.get("/{evaluation_id}", response_model=EvaluationOut)
async def get_evaluation(
    evaluation_id: uuid.UUID,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = EvaluationService(db)
    ev = await svc.get_evaluation(evaluation_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    if ev.requested_by != current_user.id and current_user.role not in ("admin", "reviewer"):
        raise HTTPException(status_code=403, detail="Not authorized")
    return ev


@router.get("", response_model=Page[EvaluationOut])
async def list_evaluations(
    model_id: uuid.UUID | None = Query(None),
    attack_id: uuid.UUID | None = Query(None),
    eval_status: str | None = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = EvaluationService(db)
    owner_id = None if current_user.role in ("admin", "reviewer") else current_user.id
    return await svc.list_evaluations(
        model_id=model_id,
        attack_id=attack_id,
        status=eval_status,
        owner_id=owner_id,
        page=page,
        limit=limit,
    )
