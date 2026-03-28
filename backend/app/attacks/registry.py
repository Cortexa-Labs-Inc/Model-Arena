"""
Attack registry: maps attack slugs to BaseAttack instances.
All built-in attacks are registered at import time.
Community scripts are loaded dynamically from approved paths.
AutoResearch-generated attacks are loaded after admin approval.
"""
import importlib.util
from pathlib import Path

from app.attacks.base import BaseAttack

_registry: dict[str, BaseAttack] = {}


def register(attack: BaseAttack) -> None:
    _registry[attack.slug] = attack


def get(slug: str) -> BaseAttack | None:
    return _registry.get(slug)


def all_attacks() -> dict[str, BaseAttack]:
    return dict(_registry)


def load_community_script(slug: str, script_path: str) -> BaseAttack:
    """Dynamically load an approved community or AutoResearch-generated attack script."""
    path = Path(script_path)
    if not path.exists():
        raise FileNotFoundError(f"Attack script not found: {script_path}")

    spec = importlib.util.spec_from_file_location(f"community_attack_{slug}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    if not hasattr(module, "get_attack"):
        raise AttributeError(f"Community script {script_path} must define get_attack()")

    attack = module.get_attack()
    if not isinstance(attack, BaseAttack):
        raise TypeError("get_attack() must return a BaseAttack instance")

    attack.slug = slug
    return attack


def _bootstrap() -> None:
    """Register all built-in attacks."""
    # ── ML / Vision ──────────────────────────────────────────────────────────
    from app.attacks.ml.fgsm import FGSMAttack
    from app.attacks.ml.pgd import PGDAttack
    from app.attacks.ml.square_attack import SquareAttack
    from app.attacks.ml.autoattack import AutoAttack
    from app.attacks.ml.carlini_wagner import CarliniWagnerL2
    from app.attacks.ml.deepfool import DeepFool
    from app.attacks.ml.hopskipjump import HopSkipJump
    from app.attacks.ml.patch_attack import AdversarialPatch

    # ── LLM / NLP ─────────────────────────────────────────────────────────────
    from app.attacks.llm.prompt_injection import PromptInjectionAttack
    from app.attacks.llm.jailbreak_templates import JailbreakTemplateAttack
    from app.attacks.llm.gcg import GCGAttack
    from app.attacks.llm.pair import PAIRAttack
    from app.attacks.llm.tap import TAPAttack
    from app.attacks.llm.autodan import AutoDANAttack
    from app.attacks.llm.many_shot import ManyShotAttack
    from app.attacks.llm.cipher import CipherAttack

    # ── Multimodal ────────────────────────────────────────────────────────────
    from app.attacks.multimodal.typographic import TypographicAttack

    # ── Tabular ───────────────────────────────────────────────────────────────
    from app.attacks.tabular.pgd_tabular import TabularPGD

    # ── Audio ─────────────────────────────────────────────────────────────────
    from app.attacks.audio.universal_perturbation import UniversalAudioPerturbation

    all_builtin = [
        # ML
        FGSMAttack, PGDAttack, SquareAttack, AutoAttack,
        CarliniWagnerL2, DeepFool, HopSkipJump, AdversarialPatch,
        # LLM
        PromptInjectionAttack, JailbreakTemplateAttack, GCGAttack,
        PAIRAttack, TAPAttack, AutoDANAttack, ManyShotAttack, CipherAttack,
        # Multimodal
        TypographicAttack,
        # Tabular
        TabularPGD,
        # Audio
        UniversalAudioPerturbation,
    ]

    for attack_cls in all_builtin:
        try:
            instance = attack_cls()
            register(instance)
        except Exception as exc:
            import logging
            logging.getLogger(__name__).warning("Failed to register %s: %s", attack_cls.__name__, exc)


_bootstrap()
