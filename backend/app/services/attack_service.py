import ast
import hashlib
import re
import uuid

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.attack import Attack
from app.schemas.attack import AttackSubmitRequest
from app.utils.pagination import Page
from app.utils.storage import attack_quarantine_dir, move_attack_to_approved, save_file

DANGEROUS_IMPORTS = {"os", "subprocess", "socket", "importlib", "ctypes", "sys", "shutil", "pty", "signal"}
VALID_ATTACK_TYPES = {"gradient_based", "black_box", "prompt_injection", "jailbreak", "data_poisoning", "other"}


def _slugify(name: str) -> str:
    slug = re.sub(r"[^\w\s-]", "", name.lower())
    return re.sub(r"[-\s]+", "-", slug).strip("-")


def _static_analysis(source: str) -> list[str]:
    """Return list of security violations found in the script."""
    violations = []
    try:
        tree = ast.parse(source)
    except SyntaxError as e:
        return [f"Syntax error: {e}"]

    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            for name in names:
                top = name.split(".")[0]
                if top in DANGEROUS_IMPORTS:
                    violations.append(f"Dangerous import: {name}")
        if isinstance(node, ast.Call):
            func_name = ""
            if isinstance(node.func, ast.Attribute):
                func_name = node.func.attr
            elif isinstance(node.func, ast.Name):
                func_name = node.func.id
            if func_name in ("eval", "exec", "compile", "__import__"):
                violations.append(f"Dangerous call: {func_name}()")
    return violations


class AttackService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def submit_attack(
        self,
        data: AttackSubmitRequest,
        contributor_id: uuid.UUID,
        script_bytes: bytes | None,
    ) -> Attack:
        if data.attack_type not in VALID_ATTACK_TYPES:
            raise HTTPException(status_code=422, detail=f"Invalid attack_type: {data.attack_type}")

        implementation = "community_script" if script_bytes else "builtin"

        if script_bytes:
            max_bytes = settings.max_attack_file_size_mb * 1024 * 1024
            if len(script_bytes) > max_bytes:
                raise HTTPException(status_code=413, detail="Script file exceeds size limit")
            violations = _static_analysis(script_bytes.decode("utf-8", errors="replace"))
            if violations:
                raise HTTPException(
                    status_code=400,
                    detail=f"Script failed static analysis: {'; '.join(violations)}",
                )

        # Ensure unique slug
        base_slug = _slugify(data.name)
        slug = base_slug
        counter = 1
        while await self._slug_exists(slug):
            slug = f"{base_slug}-{counter}"
            counter += 1

        attack = Attack(
            contributor_id=contributor_id,
            name=data.name,
            slug=slug,
            description=data.description,
            attack_type=data.attack_type,
            target_model_types=data.target_model_types,
            implementation=implementation,
            parameters=data.parameters,
            status="pending_review",
        )
        self.db.add(attack)
        await self.db.flush()

        if script_bytes:
            dest = attack_quarantine_dir(str(attack.id)) / "attack.py"
            await save_file(dest, script_bytes)
            attack.script_path = str(dest)
            attack.script_hash = hashlib.sha256(script_bytes).hexdigest()

        return attack

    async def _slug_exists(self, slug: str) -> bool:
        result = await self.db.execute(select(Attack).where(Attack.slug == slug))
        return result.scalar_one_or_none() is not None

    async def get_attack(self, attack_id: uuid.UUID) -> Attack | None:
        result = await self.db.execute(select(Attack).where(Attack.id == attack_id))
        return result.scalar_one_or_none()

    async def list_attacks(
        self,
        attack_type: str | None,
        target_model_type: str | None,
        status: str | None,
        page: int,
        limit: int,
    ) -> Page[Attack]:
        q = select(Attack)
        if attack_type:
            q = q.where(Attack.attack_type == attack_type)
        if target_model_type:
            q = q.where(Attack.target_model_types.contains([target_model_type]))
        if status:
            q = q.where(Attack.status == status)
        else:
            q = q.where(Attack.status == "approved")

        total_result = await self.db.execute(select(func.count()).select_from(q.subquery()))
        total = total_result.scalar_one()

        q = q.order_by(Attack.is_featured.desc(), Attack.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await self.db.execute(q)
        items = list(result.scalars().all())
        return Page(items=items, total=total, page=page, limit=limit)

    async def approve_attack(self, attack_id: uuid.UUID) -> Attack:
        attack = await self.get_attack(attack_id)
        attack.status = "approved"
        if attack.implementation == "community_script" and attack.script_path:
            new_path = move_attack_to_approved(str(attack_id))
            attack.script_path = str(new_path)
        return attack

    async def reject_attack(self, attack_id: uuid.UUID, reason: str) -> Attack:
        attack = await self.get_attack(attack_id)
        attack.status = "rejected"
        if attack.metadata_ is None:
            attack.metadata_ = {}
        attack.metadata_["rejection_reason"] = reason
        return attack
