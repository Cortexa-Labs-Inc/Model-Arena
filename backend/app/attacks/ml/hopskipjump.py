"""
HopSkipJump Attack (Chen et al., 2020).
Decision-based black-box attack: only needs hard-label predictions (argmax output).
Estimates the gradient sign at the decision boundary via Monte Carlo sampling.
Practical for real-world APIs that return only class labels.

Paper: https://arxiv.org/abs/1904.02144
"""
import math
from typing import Any, Callable

import torch

from app.attacks.base import AttackResult, BaseAttack


class HopSkipJump(BaseAttack):
    """
    HopSkipJump: boundary-based black-box attack.
    Uses only hard labels — works against any model API.
    """
    name = "HopSkipJump"
    slug = "hopskipjump"
    attack_type = "black_box"
    supported_model_types = ["image_classifier", "object_detector", "other"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        n_iter: int = int(parameters.get("n_iter", 64))
        n_gradient_samples: int = int(parameters.get("n_gradient_samples", 100))
        gamma: float = float(parameters.get("gamma", 1.0))
        constraint: str = parameters.get("constraint", "linf")

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n = inputs.shape[0]
        x_adv = inputs.clone()

        with torch.no_grad():
            clean_preds = model_fn(inputs).argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        successes = 0

        def _decision(x_batch: torch.Tensor, y_true: int) -> torch.Tensor:
            """Returns 1 where prediction != y_true (adversarial), 0 otherwise."""
            preds = model_fn(x_batch).argmax(1)
            return (preds != y_true).float()

        for i in range(n):
            xi = inputs[i:i+1]
            yi = labels[i].item()

            # ── Step 1: Find initial adversarial example (random noise) ──────
            x_init = None
            for _ in range(100):
                x_rand = torch.rand_like(xi)
                if _decision(x_rand, yi).item() > 0:
                    x_init = x_rand
                    break
            if x_init is None:
                continue

            x_b = x_init.clone()  # Current boundary point

            for t in range(1, n_iter + 1):
                # ── Step 2: Estimate gradient at boundary via MC sampling ─────
                delta = math.sqrt(t) * gamma / math.sqrt(n_gradient_samples)
                noise = torch.randn(n_gradient_samples, *xi.shape[1:])
                noise = noise / (noise.view(n_gradient_samples, -1).norm(dim=1, keepdim=True).view(n_gradient_samples, *([1] * (xi.dim() - 1))) + 1e-8)

                x_perturbed = (x_b + delta * noise).clamp(0, 1)
                decisions = _decision(x_perturbed, yi)  # (n_gradient_samples,)

                # Gradient estimate: mean of noise weighted by decision
                grad_est = (decisions.view(n_gradient_samples, *([1] * (xi.dim() - 1))) * noise).mean(0, keepdim=True)

                # ── Step 3: Geometric progression step toward xi ───────────
                # Binary search along the direction from x_b toward original xi
                direction = xi - x_b
                direction_norm = direction.view(-1).norm()
                if direction_norm < 1e-8:
                    break

                step_size = direction_norm / math.sqrt(t)
                x_candidate = x_b + step_size * grad_est / (grad_est.view(-1).norm() + 1e-8)
                x_candidate = x_candidate.clamp(0, 1)

                # Binary search to find boundary along direction
                x_low, x_high = xi.clone(), x_candidate.clone()
                for _ in range(25):
                    x_mid = (x_low + x_high) / 2
                    if _decision(x_mid, yi).item() > 0:
                        x_high = x_mid
                    else:
                        x_low = x_mid
                x_b = x_high.clone()

            # Final result
            with torch.no_grad():
                final_pred = model_fn(x_b).argmax(1).item()
                if final_pred != yi:
                    successes += 1
                    x_adv[i] = x_b.squeeze(0)

        final_acc = (n - successes) / n
        attack_success_rate = successes / n
        robustness_score = final_acc / clean_acc if clean_acc > 0 else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": final_acc,
                "n_iter": n_iter,
                "n_gradient_samples": n_gradient_samples,
                "constraint": constraint,
                "note": "Decision-based black-box: only hard labels used",
            },
        )
