import uuid
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.model_submission import ModelSubmission
from app.schemas.model_submission import ModelSubmitRequest
from app.utils.pagination import Page
from app.utils.storage import model_dir, save_file
from app.utils.security import encrypt_api_key

ALLOWED_EXTENSIONS = {".pt", ".pth", ".pkl", ".h5", ".onnx", ".joblib"}


class ModelService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def submit_model(
        self,
        data: ModelSubmitRequest,
        submitter_id: uuid.UUID,
        file_bytes: bytes | None,
        api_key: str | None,
    ) -> ModelSubmission:

        max_bytes = settings.max_model_file_size_mb * 1024 * 1024
        if file_bytes and len(file_bytes) > max_bytes:
            raise HTTPException(status_code=413, detail="Model file exceeds size limit")

        if data.api_endpoint:
            from app.utils.validators import validate_external_url
            validate_external_url(data.api_endpoint, field="api_endpoint")

        model = ModelSubmission(
            submitter_id=submitter_id,
            name=data.name,
            description=data.description,
            model_type=data.model_type,
            framework=data.framework,
            input_schema=data.input_schema,
            output_schema=data.output_schema,
            metadata_=data.metadata,
            api_endpoint=data.api_endpoint,
            status="pending_review",
        )

        if api_key:
            # Encrypt (not hash) so we can decrypt later for evaluation calls
            model.api_key_encrypted = encrypt_api_key(api_key)

        self.db.add(model)
        await self.db.flush()

        if file_bytes:
            dest = model_dir(str(model.id)) / "artifact"
            await save_file(dest, file_bytes)
            model.artifact_path = str(dest)

        return model

    async def get_model(self, model_id: uuid.UUID) -> ModelSubmission | None:
        result = await self.db.execute(
            select(ModelSubmission).where(ModelSubmission.id == model_id)
        )
        return result.scalar_one_or_none()

    async def list_models(
        self,
        model_type: str | None,
        framework: str | None,
        status: str | None,
        page: int,
        limit: int,
    ) -> Page[ModelSubmission]:
        q = select(ModelSubmission)
        if model_type:
            q = q.where(ModelSubmission.model_type == model_type)
        if framework:
            q = q.where(ModelSubmission.framework == framework)
        if status:
            q = q.where(ModelSubmission.status == status)

        total_result = await self.db.execute(select(func.count()).select_from(q.subquery()))
        total = total_result.scalar_one()

        q = q.order_by(ModelSubmission.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await self.db.execute(q)
        items = list(result.scalars().all())
        return Page(items=items, total=total, page=page, limit=limit)

    async def update_model(self, model_id: uuid.UUID, updates: dict) -> ModelSubmission:
        allowed = {"name", "description", "metadata_", "status"}
        model = await self.get_model(model_id)
        for key, val in updates.items():
            if key in allowed:
                setattr(model, key, val)
        return model

    async def delete_model(self, model_id: uuid.UUID) -> None:
        model = await self.get_model(model_id)
        if model:
            await self.db.delete(model)
