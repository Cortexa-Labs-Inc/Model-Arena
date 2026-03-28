"""
Projected Gradient Descent (Madry et al., 2018)
White-box, multi-step L-inf attack. Stronger than FGSM.
"""
from typing import Any, Callable

import torch
import torch.nn.functional as F

from app.attacks.base import AttackResult, BaseAttack


class PGDAttack(BaseAttack):
    name = "Projected Gradient Descent"
    slug = "pgd"
    attack_type = "gradient_based"
    supported_model_types = ["image_classifier", "text_classifier"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        epsilon: float = float(parameters.get("epsilon", 0.03))
        num_steps: int = int(parameters.get("num_steps", 40))
        step_size: float = float(parameters.get("step_size", epsilon / 10))
        random_start: bool = bool(parameters.get("random_start", True))

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        x_orig = inputs.clone().detach()

        # Clean accuracy baseline
        with torch.no_grad():
            clean_logits = model_fn(x_orig)
            clean_preds = clean_logits.argmax(dim=1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # Random start within epsilon-ball
        x_adv = x_orig.clone()
        if random_start:
            delta = torch.empty_like(x_adv).uniform_(-epsilon, epsilon)
            x_adv = (x_adv + delta).clamp(0, 1)

        for _ in range(num_steps):
            x_adv = x_adv.clone().detach().requires_grad_(True)
            logits = model_fn(x_adv)
            loss = F.cross_entropy(logits, labels)
            loss.backward()

            with torch.no_grad():
                x_adv = x_adv + step_size * x_adv.grad.sign()
                # Project back into epsilon-ball around original
                delta = (x_adv - x_orig).clamp(-epsilon, epsilon)
                x_adv = (x_orig + delta).clamp(0, 1)

        with torch.no_grad():
            adv_logits = model_fn(x_adv)
            adv_preds = adv_logits.argmax(dim=1)
            adv_acc = (adv_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - adv_acc
        robustness_score = adv_acc / clean_acc if clean_acc > 0 else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            perturbation_budget=epsilon,
            sample_count=len(labels),
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": adv_acc,
                "epsilon": epsilon,
                "num_steps": num_steps,
                "step_size": step_size,
            },
        )
