"""
Fast Gradient Sign Method (Goodfellow et al., 2014)
White-box, single-step L-inf perturbation.
"""
from typing import Any, Callable

import torch
import torch.nn.functional as F

from app.attacks.base import AttackResult, BaseAttack


class FGSMAttack(BaseAttack):
    name = "Fast Gradient Sign Method"
    slug = "fgsm"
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

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        inputs = inputs.clone().detach().requires_grad_(True)

        # Clean accuracy
        with torch.no_grad():
            clean_logits = model_fn(inputs.detach())
            clean_preds = clean_logits.argmax(dim=1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # Compute adversarial perturbation
        logits = model_fn(inputs)
        loss = F.cross_entropy(logits, labels)
        loss.backward()

        perturbation = epsilon * inputs.grad.sign()
        adv_inputs = (inputs.detach() + perturbation).clamp(0, 1)

        with torch.no_grad():
            adv_logits = model_fn(adv_inputs)
            adv_preds = adv_logits.argmax(dim=1)
            adv_acc = (adv_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - adv_acc
        # Robustness: how much accuracy was retained relative to clean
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
            },
        )
