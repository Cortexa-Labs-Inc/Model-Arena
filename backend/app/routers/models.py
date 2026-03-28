import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.routers.auth import get_current_user
from app.schemas.evaluation import EvaluationOut
from app.schemas.model_submission import EvaluateRequest, ModelOut, ModelSubmitRequest, ModelSummary
from app.services.evaluation_service import EvaluationService
from app.services.model_service import ModelService
from app.utils.pagination import Page

router = APIRouter(prefix="/models", tags=["models"])


@router.get("", response_model=Page[ModelSummary])
async def list_models(
    model_type: str | None = Query(None),
    framework: str | None = Query(None),
    status: str | None = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    svc = ModelService(db)
    return await svc.list_models(model_type=model_type, framework=framework, status=status, page=page, limit=limit)


@router.get("/{model_id}", response_model=ModelOut)
async def get_model(model_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    svc = ModelService(db)
    model = await svc.get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@router.post("", response_model=ModelOut, status_code=status.HTTP_201_CREATED)
async def submit_model(
    metadata: str = Form(..., description="JSON string of ModelSubmitRequest"),
    file: UploadFile | None = File(None),
    api_key: str | None = Form(None),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    import json

    try:
        data = ModelSubmitRequest.model_validate_json(metadata)
    except Exception as e:
        raise HTTPException(status_code=422, detail=str(e))

    if api_key is not None:
        if len(api_key) < 8 or len(api_key) > 512:
            raise HTTPException(status_code=422, detail="api_key must be 8–512 characters")
        # Allow only printable ASCII (no control chars or whitespace)
        if not api_key.isprintable() or any(c.isspace() for c in api_key):
            raise HTTPException(status_code=422, detail="api_key contains invalid characters")

    file_bytes = None
    if file:
        file_bytes = await file.read()
        from app.utils.validators import validate_model_file
        validate_model_file(file.filename or "", file_bytes)

    svc = ModelService(db)
    return await svc.submit_model(data, current_user.id, file_bytes=file_bytes, api_key=api_key)


@router.patch("/{model_id}", response_model=ModelOut)
async def update_model(
    model_id: uuid.UUID,
    body: dict,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ModelService(db)
    model = await svc.get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    if model.submitter_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    return await svc.update_model(model_id, body)


@router.delete("/{model_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_model(
    model_id: uuid.UUID,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ModelService(db)
    model = await svc.get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    if model.submitter_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await svc.delete_model(model_id)


@router.post("/{model_id}/evaluate", response_model=list[EvaluationOut], status_code=status.HTTP_201_CREATED)
async def trigger_evaluation(
    model_id: uuid.UUID,
    body: EvaluateRequest,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = ModelService(db)
    model = await svc.get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    if model.status != "active":
        raise HTTPException(status_code=400, detail="Model must be active before evaluation")

    eval_svc = EvaluationService(db)
    return await eval_svc.create_evaluations(model_id, body.attack_ids, body.parameters, current_user.id)


@router.get("/{model_id}/evaluations", response_model=Page[EvaluationOut])
async def list_model_evaluations(
    model_id: uuid.UUID,
    eval_status: str | None = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    eval_svc = EvaluationService(db)
    return await eval_svc.list_evaluations(model_id=model_id, status=eval_status, page=page, limit=limit)
