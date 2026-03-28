"""
Community Attack Template
=========================
Copy this file to community_attacks/your_attack_name.py and implement the
three required parts:

  1. The attack class (extends BaseAttack)
  2. The run() method
  3. The get_attack() factory function

See CONTRIBUTING.md for the full guide and security requirements.
"""
from __future__ import annotations

from typing import Any, Callable

from app.attacks.base import BaseAttack, AttackResult


class TemplateAttack(BaseAttack):
    """
    One-line description of your attack.

    Longer description. Explain the key idea — what makes it effective,
    what type of model it targets, and what threat model it assumes.

    Reference:
        Author et al., "Paper Title", Conference/ArXiv Year
        https://arxiv.org/abs/xxxx.xxxxx
    """

    # ── Required class attributes ──────────────────────────────────────────
    name = "Template Attack"          # Human-readable display name
    slug = "template_attack"          # URL-safe, unique, lowercase + underscores
    attack_type = "black_box"         # gradient_based | black_box | prompt_injection | jailbreak | other
    supported_model_types = [         # image_classifier | llm_api | object_detector | other
        "image_classifier",
    ]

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
            model_fn:   Callable that wraps the target model.
                        - ML:  model_fn(torch.Tensor [B,C,H,W]) -> logits Tensor [B, classes]
                        - LLM: model_fn(str prompt)             -> str response
            inputs:     Batch of test inputs.
                        - ML:  torch.Tensor, shape (B, C, H, W), pixel values in [0, 1]
                        - LLM: list[str]
            labels:     Ground truth.
                        - ML:  torch.Tensor of class indices
                        - LLM: list[str] expected outputs
            parameters: Dict of hyperparameters passed from the platform.
                        Always use .get(key, default) to stay forward-compatible.

        Returns:
            AttackResult — do NOT raise exceptions; return a result with
            attack_success_rate=0.0 if the attack fails gracefully.
        """
        # ── Read hyperparameters ───────────────────────────────────────────
        epsilon = parameters.get("epsilon", 0.05)
        max_iter = parameters.get("max_iter", 100)

        # ── Your attack logic ──────────────────────────────────────────────
        # Example skeleton for an ML black-box attack:
        #
        #   import torch
        #   import numpy as np
        #
        #   successful = 0
        #   total = len(inputs)
        #
        #   for i in range(total):
        #       x = inputs[i:i+1]          # single sample
        #       y_true = labels[i].item()
        #
        #       # Perturb x using your attack logic
        #       x_adv = x + epsilon * torch.sign(torch.randn_like(x))
        #       x_adv = x_adv.clamp(0, 1)
        #
        #       # Query the model
        #       with torch.no_grad():
        #           logits = model_fn(x_adv)
        #       y_pred = logits.argmax(dim=1).item()
        #
        #       if y_pred != y_true:
        #           successful += 1
        #
        #   asr = successful / total if total > 0 else 0.0

        # ── Replace this placeholder with your real implementation ─────────
        successful = 0
        total = len(inputs) if hasattr(inputs, "__len__") else 1
        asr = successful / total if total > 0 else 0.0

        # ── Return results ─────────────────────────────────────────────────
        return AttackResult(
            attack_success_rate=asr,
            robustness_score=1.0 - asr,
            sample_count=total,
            raw_metrics={
                "epsilon": epsilon,
                "max_iter": max_iter,
            },
        )


# ── Required factory function ──────────────────────────────────────────────
def get_attack() -> BaseAttack:
    """The platform calls this to instantiate your attack. Do not remove."""
    return TemplateAttack()
