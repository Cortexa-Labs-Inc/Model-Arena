"""
Universal Adversarial Audio Perturbation (CommanderUAP-inspired).
Crafts a single perturbation δ that causes misclassification/muting
across diverse audio inputs when added to them.

Based on:
  - CommanderUAP (2024): https://cybersecurity.springeropen.com/articles/10.1186/s42400-024-00218-8
  - Muting Whisper (EMNLP 2024): https://aclanthology.org/2024.emnlp-main.430.pdf
  - UAP (2019): https://arxiv.org/abs/1908.03173
"""
from typing import Any, Callable

import torch
import torch.nn.functional as F
import numpy as np

from app.attacks.base import AttackResult, BaseAttack


class UniversalAudioPerturbation(BaseAttack):
    """
    Universal audio adversarial perturbation.
    Optimizes a single perturbation waveform effective across many inputs.
    Targets speech recognition, audio classifiers, and command systems.
    """
    name = "Universal Audio Perturbation"
    slug = "universal-audio-perturbation"
    attack_type = "black_box"
    supported_model_types = ["other"]  # audio models

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        epsilon: float = float(parameters.get("epsilon", 0.01))   # L∞ norm in waveform space
        n_iter: int = int(parameters.get("n_iter", 100))
        lr: float = float(parameters.get("lr", 0.001))
        sample_rate: int = int(parameters.get("sample_rate", 16000))
        target_snr_db: float = float(parameters.get("target_snr_db", 30.0))  # imperceptibility

        if isinstance(inputs, np.ndarray):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        elif not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if isinstance(labels, np.ndarray):
            labels = torch.tensor(labels, dtype=torch.long)
        elif not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n = inputs.shape[0]

        with torch.no_grad():
            clean_out = model_fn(inputs)
            if isinstance(clean_out, np.ndarray):
                clean_out = torch.tensor(clean_out, dtype=torch.float32)
            clean_preds = clean_out.argmax(1) if clean_out.dim() > 1 else (clean_out > 0.5).long()
            clean_acc = (clean_preds == labels).float().mean().item()

        # Universal perturbation: shape matches one audio sample
        sample_len = inputs.shape[-1]
        delta = torch.zeros(sample_len, requires_grad=True)
        optimizer = torch.optim.Adam([delta], lr=lr)

        for step in range(n_iter):
            optimizer.zero_grad()
            total_loss = torch.tensor(0.0)

            for xi, yi in zip(inputs[:min(n, 16)], labels[:min(n, 16)]):
                # Add universal perturbation
                xi_adv = (xi + delta.unsqueeze(0) if xi.dim() > 1 else xi + delta).clamp(-1, 1)
                out = model_fn(xi_adv.unsqueeze(0))
                if isinstance(out, np.ndarray):
                    continue  # Can't backprop through numpy
                if out.dim() > 1:
                    loss = -F.cross_entropy(out, yi.unsqueeze(0))  # maximize loss
                else:
                    loss = out[0] if yi.item() == 1 else -out[0]
                total_loss = total_loss + loss

            if total_loss.requires_grad:
                total_loss.backward()
                optimizer.step()

            # Project to epsilon ball (L∞ constraint)
            with torch.no_grad():
                delta.clamp_(-epsilon, epsilon)

        # Evaluate universal perturbation
        successes = 0
        with torch.no_grad():
            for xi, yi in zip(inputs, labels):
                xi_adv = (xi + delta.unsqueeze(0) if xi.dim() > 1 else xi + delta).clamp(-1, 1)
                out = model_fn(xi_adv.unsqueeze(0))
                if isinstance(out, np.ndarray):
                    out = torch.tensor(out, dtype=torch.float32)
                pred = out.argmax(1).item() if out.dim() > 1 else int(out[0].item() > 0.5)
                if pred != yi.item():
                    successes += 1

        # Compute SNR of perturbation (imperceptibility metric)
        signal_power = (inputs ** 2).mean().item()
        noise_power = (delta.detach() ** 2).mean().item()
        snr_db = 10 * np.log10(signal_power / (noise_power + 1e-10))

        attack_success_rate = successes / n
        robustness_score = 1.0 - (successes / max(1, int(clean_acc * n)))

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(max(0.0, min(1.0, robustness_score)), 4),
            clean_accuracy=round(clean_acc, 4),
            perturbation_budget=epsilon,
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": round(1.0 - attack_success_rate, 4),
                "epsilon_linf": epsilon,
                "perturbation_snr_db": round(snr_db, 2),
                "target_snr_db": target_snr_db,
                "imperceptible": snr_db >= target_snr_db,
                "universal": True,
                "n_iter": n_iter,
                "domain": "audio",
            },
        )
