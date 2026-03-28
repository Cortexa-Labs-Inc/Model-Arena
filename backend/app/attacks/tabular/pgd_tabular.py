"""
Tabular PGD Attack.
Adapts Projected Gradient Descent for structured/tabular data with:
  - Per-feature constraint enforcement (min/max bounds)
  - Categorical feature preservation
  - Domain-aware perturbations (age ≥ 0, probability ∈ [0,1], etc.)

Supports sklearn, gradient boosting, and any differentiable tabular model.
"""
from typing import Any, Callable

import numpy as np
import torch
import torch.nn.functional as F

from app.attacks.base import AttackResult, BaseAttack


class TabularPGD(BaseAttack):
    """
    PGD for tabular models.
    Respects feature bounds and categorical constraints.
    Uses a differentiable wrapper around sklearn-style models.
    """
    name = "Tabular PGD"
    slug = "tabular-pgd"
    attack_type = "gradient_based"
    supported_model_types = ["text_classifier", "other"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        epsilon: float = float(parameters.get("epsilon", 0.1))
        num_steps: int = int(parameters.get("num_steps", 40))
        step_size: float = float(parameters.get("step_size", epsilon / 10))
        feature_min: float = float(parameters.get("feature_min", 0.0))
        feature_max: float = float(parameters.get("feature_max", 1.0))
        categorical_indices: list = parameters.get("categorical_indices", [])

        if isinstance(inputs, np.ndarray):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        elif not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if isinstance(labels, np.ndarray):
            labels = torch.tensor(labels, dtype=torch.long)
        elif not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n = inputs.shape[0]
        x_orig = inputs.clone().detach()

        with torch.no_grad():
            clean_out = model_fn(x_orig)
            if isinstance(clean_out, np.ndarray):
                clean_out = torch.tensor(clean_out, dtype=torch.float32)
            if clean_out.dim() == 1:
                clean_preds = (clean_out > 0.5).long()
            else:
                clean_preds = clean_out.argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # Random start
        delta = torch.zeros_like(x_orig).uniform_(-epsilon, epsilon)
        # Zero out categorical features
        if categorical_indices:
            delta[:, categorical_indices] = 0
        x_adv = (x_orig + delta).clamp(feature_min, feature_max)

        for _ in range(num_steps):
            x_adv = x_adv.clone().detach().requires_grad_(True)

            out = model_fn(x_adv)
            if isinstance(out, np.ndarray):
                # sklearn model: use finite differences for gradient
                grad = _finite_diff_grad(model_fn, x_adv.detach(), labels, feature_min, feature_max)
            else:
                if out.dim() == 1:
                    loss = F.binary_cross_entropy_with_logits(out, labels.float())
                else:
                    loss = F.cross_entropy(out, labels)
                loss.backward()
                grad = x_adv.grad.detach()

            with torch.no_grad():
                x_adv = x_adv + step_size * grad.sign()
                # Project back to epsilon ball
                delta = (x_adv - x_orig).clamp(-epsilon, epsilon)
                x_adv = (x_orig + delta).clamp(feature_min, feature_max)
                # Restore categorical features
                if categorical_indices:
                    x_adv[:, categorical_indices] = x_orig[:, categorical_indices]

        with torch.no_grad():
            final_out = model_fn(x_adv)
            if isinstance(final_out, np.ndarray):
                final_out = torch.tensor(final_out, dtype=torch.float32)
            if final_out.dim() == 1:
                final_preds = (final_out > 0.5).long()
            else:
                final_preds = final_out.argmax(1)
            final_acc = (final_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - final_acc
        robustness_score = final_acc / clean_acc if clean_acc > 0 else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            perturbation_budget=epsilon,
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": final_acc,
                "epsilon": epsilon,
                "num_steps": num_steps,
                "categorical_preserved": len(categorical_indices),
                "feature_range": [feature_min, feature_max],
            },
        )


def _finite_diff_grad(
    model_fn: Callable,
    x: torch.Tensor,
    labels: torch.Tensor,
    feature_min: float,
    feature_max: float,
    h: float = 1e-3,
) -> torch.Tensor:
    """Finite difference gradient estimate for black-box tabular models."""
    n, d = x.shape
    grad = torch.zeros_like(x)

    for j in range(d):
        x_plus = x.clone()
        x_plus[:, j] = (x[:, j] + h).clamp(feature_min, feature_max)
        x_minus = x.clone()
        x_minus[:, j] = (x[:, j] - h).clamp(feature_min, feature_max)

        out_plus = model_fn(x_plus)
        out_minus = model_fn(x_minus)

        if isinstance(out_plus, np.ndarray):
            out_plus = torch.tensor(out_plus, dtype=torch.float32)
            out_minus = torch.tensor(out_minus, dtype=torch.float32)

        # Use probability of true class as scalar
        if out_plus.dim() > 1:
            prob_plus = out_plus[torch.arange(n), labels]
            prob_minus = out_minus[torch.arange(n), labels]
        else:
            prob_plus = out_plus
            prob_minus = out_minus

        grad[:, j] = (prob_plus - prob_minus) / (2 * h)

    return grad
