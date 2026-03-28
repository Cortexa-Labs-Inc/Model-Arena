import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.routers.auth import get_current_user, require_role
from app.schemas.attack import AttackOut, AttackRejectRequest, AttackSubmitRequest
from app.services.attack_service import AttackService
from app.utils.pagination import Page

router = APIRouter(prefix="/attacks", tags=["attacks"])


@router.get("", response_model=Page[AttackOut])
async def list_attacks(
    attack_type: str | None = Query(None),
    target_model_type: str | None = Query(None),
    attack_status: str | None = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    svc = AttackService(db)
    return await svc.list_attacks(
        attack_type=attack_type,
        target_model_type=target_model_type,
        status=attack_status,
        page=page,
        limit=limit,
    )


@router.get("/{attack_id}", response_model=AttackOut)
async def get_attack(attack_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    svc = AttackService(db)
    attack = await svc.get_attack(attack_id)
    if not attack:
        raise HTTPException(status_code=404, detail="Attack not found")
    return attack


@router.post("", response_model=AttackOut, status_code=status.HTTP_201_CREATED)
async def submit_attack(
    metadata: str = Form(..., description="JSON string of AttackSubmitRequest"),
    script: UploadFile | None = File(None),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        data = AttackSubmitRequest.model_validate_json(metadata)
    except Exception as e:
        raise HTTPException(status_code=422, detail=str(e))

    svc = AttackService(db)
    script_bytes = await script.read() if script else None
    return await svc.submit_attack(data, current_user.id, script_bytes=script_bytes)


@router.patch("/{attack_id}/approve", response_model=AttackOut)
async def approve_attack(
    attack_id: uuid.UUID,
    current_user=Depends(require_role("admin", "reviewer")),
    db: AsyncSession = Depends(get_db),
):
    svc = AttackService(db)
    attack = await svc.get_attack(attack_id)
    if not attack:
        raise HTTPException(status_code=404, detail="Attack not found")
    return await svc.approve_attack(attack_id)


@router.patch("/{attack_id}/reject", response_model=AttackOut)
async def reject_attack(
    attack_id: uuid.UUID,
    body: AttackRejectRequest,
    current_user=Depends(require_role("admin", "reviewer")),
    db: AsyncSession = Depends(get_db),
):
    svc = AttackService(db)
    attack = await svc.get_attack(attack_id)
    if not attack:
        raise HTTPException(status_code=404, detail="Attack not found")
    return await svc.reject_attack(attack_id, body.reason)
