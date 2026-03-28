import hashlib
import os
import shutil
from pathlib import Path

import aiofiles

from app.config import settings


def _base_path() -> Path:
    return Path(settings.storage_path)


def model_dir(model_id: str) -> Path:
    return _base_path() / "models" / model_id


def attack_quarantine_dir(attack_id: str) -> Path:
    return _base_path() / "attacks" / "quarantine" / attack_id


def attack_approved_dir(attack_id: str) -> Path:
    return _base_path() / "attacks" / "approved" / attack_id


async def save_file(dest: Path, data: bytes) -> str:
    dest.parent.mkdir(parents=True, exist_ok=True)
    async with aiofiles.open(dest, "wb") as f:
        await f.write(data)
    return str(dest)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def move_attack_to_approved(attack_id: str) -> Path:
    src = attack_quarantine_dir(attack_id) / "attack.py"
    dst_dir = attack_approved_dir(attack_id)
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst = dst_dir / "attack.py"
    shutil.move(str(src), str(dst))
    return dst


def delete_attack_files(attack_id: str) -> None:
    for d in [attack_quarantine_dir(attack_id), attack_approved_dir(attack_id)]:
        if d.exists():
            shutil.rmtree(d)
