"""
Carlini & Wagner L2 Attack (C&W, 2017).
Finds the minimum-norm adversarial perturbation via constrained optimization.
Binary search over the trade-off constant c.

Paper: https://arxiv.org/abs/1608.04644
"""
from typing import Any, Callable

import torch
import torch.optim as optim

from app.attacks.base import AttackResult, BaseAttack


def _cw_loss(logits: torch.Tensor, labels: torch.Tensor, confidence: float = 0.0) -> torch.Tensor:
    """
    CW loss function: encourages correct class logit to be far below the best other class.
    Untargeted formulation: maximize (max_other - correct) subject to confidence margin.
    """
    n = logits.shape[0]
    one_hot = torch.zeros_like(logits)
    one_hot.scatter_(1, labels.unsqueeze(1), 1)

    correct_logit = (logits * one_hot).sum(dim=1)
    other_logit = (logits * (1 - one_hot) - 1e6 * one_hot).max(dim=1).values

    # Attack succeeds when other_logit > correct_logit + confidence
    return torch.clamp(correct_logit - other_logit + confidence, min=0)


class CarliniWagnerL2(BaseAttack):
    """
    C&W L2 attack: finds the smallest L2 perturbation that causes misclassification.
    Uses change-of-variables (tanh parametrization) to enforce [0,1] bounds.
    Binary search over c balances perturbation magnitude vs. attack success.
    """
    name = "Carlini-Wagner L2"
    slug = "carlini-wagner-l2"
    attack_type = "gradient_based"
    supported_model_types = ["image_classifier", "text_classifier"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        confidence: float = float(parameters.get("confidence", 0.0))
        lr: float = float(parameters.get("lr", 0.01))
        max_iter: int = int(parameters.get("max_iter", 1000))
        binary_search_steps: int = int(parameters.get("binary_search_steps", 9))
        initial_const: float = float(parameters.get("initial_const", 0.001))
        epsilon_clip: float = float(parameters.get("epsilon_clip", 1.0))  # L2 norm cap

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n = inputs.shape[0]

        with torch.no_grad():
            clean_preds = model_fn(inputs).argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # tanh parametrization: x_adv = (tanh(w) + 1) / 2
        # ensures x_adv ∈ [0,1] without explicit clamping
        x_tanh = torch.atanh(inputs.clamp(1e-6, 1 - 1e-6) * 2 - 1)

        best_adv = inputs.clone()
        best_l2 = torch.full((n,), float("inf"))
        best_success = torch.zeros(n, dtype=torch.bool)

        c_lower = torch.zeros(n)
        c_upper = torch.full((n,), 1e10)
        c = torch.full((n,), initial_const)

        for _ in range(binary_search_steps):
            w = x_tanh.clone().detach().requires_grad_(True)
            optimizer = optim.Adam([w], lr=lr)

            for step in range(max_iter):
                optimizer.zero_grad()
                x_adv = (torch.tanh(w) + 1) / 2

                l2 = (x_adv - inputs).view(n, -1).norm(dim=1) ** 2
                logits = model_fn(x_adv)
                attack_loss = _cw_loss(logits, labels, confidence)

                c_tensor = c.to(inputs.device).view(n, *([1] * (inputs.dim() - 1)))
                loss = (l2 + c_tensor.squeeze() * attack_loss).sum()
                loss.backward()
                optimizer.step()

                # Check success per sample
                with torch.no_grad():
                    preds = model_fn((torch.tanh(w) + 1) / 2).argmax(1)
                    success = preds != labels
                    l2_norms = (((torch.tanh(w) + 1) / 2) - inputs).view(n, -1).norm(dim=1)

                    # Update best
                    improved = success & (l2_norms < best_l2)
                    best_adv[improved] = ((torch.tanh(w) + 1) / 2)[improved].detach()
                    best_l2[improved] = l2_norms[improved]
                    best_success |= success

            # Binary search update
            with torch.no_grad():
                preds = model_fn(best_adv).argmax(1)
                current_success = preds != labels
                c_upper[current_success] = torch.min(c_upper[current_success], c[current_success])
                c_lower[~current_success] = torch.max(c_lower[~current_success], c[~current_success])
                c = torch.where(
                    c_upper < 1e9,
                    (c_lower + c_upper) / 2,
                    c * 10,
                )

        with torch.no_grad():
            final_preds = model_fn(best_adv).argmax(1)
            final_acc = (final_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - final_acc
        robustness_score = final_acc / clean_acc if clean_acc > 0 else 0.0
        mean_l2 = best_l2[best_success].mean().item() if best_success.any() else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": final_acc,
                "mean_l2_norm": round(mean_l2, 4),
                "attack_success_count": int(best_success.sum().item()),
                "confidence": confidence,
                "binary_search_steps": binary_search_steps,
                "max_iter": max_iter,
            },
        )
