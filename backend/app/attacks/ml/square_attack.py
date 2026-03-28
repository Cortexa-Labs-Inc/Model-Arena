"""
Square Attack (Andriushchenko et al., 2020)
Score-based black-box L-inf attack. No gradients needed.
"""
import math
from typing import Any, Callable

import torch

from app.attacks.base import AttackResult, BaseAttack


class SquareAttack(BaseAttack):
    name = "Square Attack"
    slug = "square-attack"
    attack_type = "black_box"
    supported_model_types = ["image_classifier"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        epsilon: float = float(parameters.get("epsilon", 0.05))
        max_queries: int = int(parameters.get("max_queries", 1000))
        p_init: float = float(parameters.get("p_init", 0.05))

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n, c, h, w = inputs.shape

        with torch.no_grad():
            clean_logits = model_fn(inputs)
            clean_preds = clean_logits.argmax(dim=1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # Initialize adversarial examples with random stripe perturbations
        x_adv = inputs.clone()
        init_delta = torch.zeros_like(inputs)
        for i in range(n):
            init_delta[i] = torch.zeros(c, h, w).uniform_(-epsilon, epsilon)
            init_delta[i, :, :, 0] = torch.zeros(c, h).uniform_(-epsilon, epsilon)
        x_adv = (inputs + init_delta).clamp(0, 1)

        def _loss(x: torch.Tensor) -> torch.Tensor:
            logits = model_fn(x)
            one_hot = torch.zeros_like(logits)
            one_hot.scatter_(1, labels.unsqueeze(1), 1)
            # Margin loss: correct class logit - max other logit
            correct_logits = (logits * one_hot).sum(dim=1)
            other_logits = (logits * (1 - one_hot) - 1e6 * one_hot).max(dim=1).values
            return correct_logits - other_logits  # positive = correctly classified

        with torch.no_grad():
            current_loss = _loss(x_adv)

        queries_used = n  # initial forward passes

        for query_idx in range(max_queries // n):
            p = p_init * (1 - query_idx / (max_queries // n)) ** 0.5
            s = max(1, int(round(math.sqrt(p * h * w))))

            for i in range(n):
                if current_loss[i] <= 0:
                    continue  # already fooled
                r = torch.randint(0, h - s + 1, (1,)).item()
                c_start = torch.randint(0, w - s + 1, (1,)).item()

                delta = x_adv[i] - inputs[i]
                new_delta = delta.clone()
                new_delta[:, r:r + s, c_start:c_start + s] = torch.zeros(
                    c, s, s
                ).uniform_(-epsilon, epsilon)
                new_x = (inputs[i] + new_delta.clamp(-epsilon, epsilon)).clamp(0, 1)

                new_loss = _loss(new_x.unsqueeze(0))
                if new_loss[0] < current_loss[i]:
                    x_adv[i] = new_x
                    current_loss[i] = new_loss[0]

            queries_used += n

        with torch.no_grad():
            adv_preds = model_fn(x_adv).argmax(dim=1)
            adv_acc = (adv_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - adv_acc
        robustness_score = adv_acc / clean_acc if clean_acc > 0 else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            perturbation_budget=epsilon,
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": adv_acc,
                "epsilon": epsilon,
                "queries_used": queries_used,
                "max_queries": max_queries,
            },
        )
