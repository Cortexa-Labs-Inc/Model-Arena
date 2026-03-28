from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Callable


@dataclass
class AttackResult:
    attack_success_rate: float       # fraction 0–1 of inputs where attack succeeded
    robustness_score: float          # 1 - attack_success_rate (normalized for ML)
    sample_count: int
    raw_metrics: dict = field(default_factory=dict)
    clean_accuracy: float | None = None
    perturbation_budget: float | None = None
    perturbed_examples: list | None = None   # optional, for visualization


class BaseAttack(ABC):
    name: str = ""
    slug: str = ""
    attack_type: str = ""
    supported_model_types: list[str] = []

    @abstractmethod
    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        """
        Execute the attack.

        Args:
            model_fn: Callable that takes inputs and returns predictions.
                      For ML models: model_fn(batch_tensor) -> logits tensor
                      For LLMs: model_fn(prompt_str) -> response_str
            inputs:   Test samples (tensor for ML, list[str] for LLMs)
            labels:   Ground truth (tensor for ML, list[str] expected outputs for LLMs)
            parameters: Hyperparameters (epsilon, num_steps, etc.)

        Returns:
            AttackResult with scores and metadata
        """
        ...


def get_attack() -> BaseAttack:
    """Community scripts must expose this factory function."""
    raise NotImplementedError("Community attack scripts must implement get_attack()")
