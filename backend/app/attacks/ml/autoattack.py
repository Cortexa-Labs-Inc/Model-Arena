"""
AutoAttack (Croce & Hein, 2020) — Gold standard for adversarial robustness evaluation.
Ensemble of four parameter-free attacks:
  1. APGD-CE  : Auto-PGD with cross-entropy loss (white-box)
  2. APGD-DLR : Auto-PGD with DLR loss — invariant to logit scaling (white-box)
  3. FAB       : Fast Adaptive Boundary — minimal norm (white-box)
  4. Square    : Score-based black-box (no gradients)

Paper: https://arxiv.org/abs/2003.01690
"""
from typing import Any, Callable

import torch
import torch.nn.functional as F

from app.attacks.base import AttackResult, BaseAttack


# ─────────────────────────────────────────────────────────────────────────────
# APGD helpers
# ─────────────────────────────────────────────────────────────────────────────

def _dlr_loss(logits: torch.Tensor, labels: torch.Tensor) -> torch.Tensor:
    """
    Difference of Logits Ratio (DLR) loss.
    Scale-invariant: unaffected by logit multipliers used in some defenses.
    """
    n = logits.shape[0]
    sorted_logits, sorted_idx = logits.sort(dim=1, descending=True)

    # Correct class logit
    correct = logits[torch.arange(n), labels]
    # Highest wrong-class logit
    top1 = sorted_logits[:, 0]
    top1 = torch.where(sorted_idx[:, 0] == labels, sorted_logits[:, 1], top1)
    # Third-highest logit (denominator stabiliser)
    denom = sorted_logits[:, 0] - sorted_logits[:, 2] + 1e-12

    return -(correct - top1) / denom


def _apgd(
    model_fn: Callable,
    x: torch.Tensor,
    labels: torch.Tensor,
    epsilon: float,
    n_iter: int,
    loss_fn: str,
    n_restarts: int,
    alpha_init: float = 0.75,
) -> torch.Tensor:
    """
    Auto-PGD: adaptive step-size PGD with checkpointing.
    Eliminates the need to tune step size manually.
    """
    x_orig = x.clone().detach()
    best_adv = x.clone().detach()

    with torch.no_grad():
        clean_logits = model_fn(x_orig)
        clean_preds = clean_logits.argmax(1)
        # Only attack correctly-classified samples
        correctly_classified = clean_preds == labels

    for _ in range(n_restarts):
        # Random start
        delta = torch.empty_like(x_orig).uniform_(-epsilon, epsilon)
        x_adv = (x_orig + delta).clamp(0, 1)

        step_size = alpha_init * epsilon
        # Checkpointing: track loss to detect stagnation
        loss_best = torch.full((x.shape[0],), -float("inf"))
        x_adv_best = x_adv.clone()

        w = n_iter  # checkpoint interval
        checkpoint_loss = None
        stagnation_counter = 0

        for it in range(n_iter):
            x_adv = x_adv.clone().detach().requires_grad_(True)
            logits = model_fn(x_adv)

            if loss_fn == "ce":
                loss = F.cross_entropy(logits, labels, reduction="none")
            else:  # dlr
                loss = _dlr_loss(logits, labels)

            loss.sum().backward()
            grad = x_adv.grad.detach()

            with torch.no_grad():
                # Momentum-like update
                x_adv_new = x_adv + step_size * grad.sign()
                delta = (x_adv_new - x_orig).clamp(-epsilon, epsilon)
                x_adv = (x_orig + delta).clamp(0, 1)

                # Track per-sample best
                improved = loss > loss_best
                x_adv_best = torch.where(
                    improved.view(-1, *([1] * (x.dim() - 1))), x_adv, x_adv_best
                )
                loss_best = torch.max(loss_best, loss)

            # Adaptive step size: reduce if stagnating
            if (it + 1) % (w // 4) == 0:
                if checkpoint_loss is not None and (loss_best - checkpoint_loss).mean() < 0.01:
                    step_size = step_size / 2
                    stagnation_counter += 1
                checkpoint_loss = loss_best.clone()

        # Update global best for fooled samples
        with torch.no_grad():
            adv_logits = model_fn(x_adv_best)
            adv_preds = adv_logits.argmax(1)
            newly_fooled = (adv_preds != labels) & correctly_classified
            best_adv = torch.where(
                newly_fooled.view(-1, *([1] * (x.dim() - 1))), x_adv_best, best_adv
            )

    return best_adv


def _fab_attack(
    model_fn: Callable,
    x: torch.Tensor,
    labels: torch.Tensor,
    epsilon: float,
    n_iter: int,
) -> torch.Tensor:
    """
    Fast Adaptive Boundary (FAB) attack.
    Finds the minimal L2/Linf perturbation to cross the decision boundary
    by iteratively projecting onto the closest linearized boundary.
    """
    x_adv = x.clone().detach()
    x_orig = x.clone().detach()

    for _ in range(n_iter):
        x_adv.requires_grad_(True)
        logits = model_fn(x_adv)
        n, k = logits.shape

        # For each sample, find the nearest class boundary
        correct_logit = logits[torch.arange(n), labels].unsqueeze(1)
        margins = logits - correct_logit
        # Zero out correct class
        margins[torch.arange(n), labels] = float("inf")
        nearest_class = margins.argmin(dim=1)

        # Compute gradient of margin w.r.t. input
        margin_val = logits[torch.arange(n), nearest_class] - logits[torch.arange(n), labels]
        margin_val.sum().backward()
        grad = x_adv.grad.detach()

        with torch.no_grad():
            # Gradient step toward boundary
            grad_norm = grad.view(n, -1).norm(dim=1, keepdim=True).view(n, *([1] * (x.dim() - 1)))
            step = margin_val.view(n, *([1] * (x.dim() - 1))) / (grad_norm ** 2 + 1e-8) * grad
            x_adv = x_adv.detach() - step
            # Project onto epsilon-ball and [0,1]
            delta = (x_adv - x_orig).clamp(-epsilon, epsilon)
            x_adv = (x_orig + delta).clamp(0, 1)

    return x_adv.detach()


class AutoAttack(BaseAttack):
    """
    AutoAttack ensemble: the standard evaluation for adversarial robustness.
    Combines APGD-CE + APGD-DLR + FAB + Square Attack.
    """
    name = "AutoAttack"
    slug = "autoattack"
    attack_type = "gradient_based"
    supported_model_types = ["image_classifier", "text_classifier"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        epsilon: float = float(parameters.get("epsilon", 8 / 255))
        n_iter: int = int(parameters.get("n_iter", 100))
        n_restarts: int = int(parameters.get("n_restarts", 1))

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        with torch.no_grad():
            clean_logits = model_fn(inputs)
            clean_preds = clean_logits.argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # ── Stage 1: APGD-CE (white-box, cross-entropy) ──────────────────────
        x_adv = _apgd(model_fn, inputs, labels, epsilon, n_iter, "ce", n_restarts)

        # ── Stage 2: APGD-DLR (white-box, DLR loss — scale invariant) ────────
        x_adv2 = _apgd(model_fn, inputs, labels, epsilon, n_iter, "dlr", n_restarts)
        with torch.no_grad():
            fooled1 = model_fn(x_adv).argmax(1) != labels
            fooled2 = model_fn(x_adv2).argmax(1) != labels
            # Keep whichever fooled the sample
            x_adv = torch.where(fooled2.view(-1, 1, 1, 1) & ~fooled1.view(-1, 1, 1, 1), x_adv2, x_adv)

        # ── Stage 3: FAB (minimal perturbation, finds boundary) ──────────────
        not_yet_fooled_mask = model_fn(x_adv).argmax(1) == labels
        if not_yet_fooled_mask.any():
            x_sub = inputs[not_yet_fooled_mask]
            y_sub = labels[not_yet_fooled_mask]
            x_fab = _fab_attack(model_fn, x_sub, y_sub, epsilon, min(n_iter, 50))
            x_adv[not_yet_fooled_mask] = x_fab

        # ── Stage 4: Square Attack (black-box, no gradients) ─────────────────
        # Import and run on remaining unfooled samples
        from app.attacks.ml.square_attack import SquareAttack
        still_unfooled = model_fn(x_adv).argmax(1) == labels
        if still_unfooled.any():
            sq = SquareAttack()
            sq_result = sq.run(
                model_fn,
                inputs[still_unfooled],
                labels[still_unfooled],
                {**parameters, "max_queries": parameters.get("max_queries", 5000)},
            )
            # We can't easily get the perturbed examples from SquareAttack result
            # so we re-run just to get the adversarial examples inline
            x_sq = _square_inline(model_fn, inputs[still_unfooled], labels[still_unfooled], epsilon)
            x_adv[still_unfooled] = x_sq

        with torch.no_grad():
            final_preds = model_fn(x_adv).argmax(1)
            final_acc = (final_preds == labels).float().mean().item()

        attack_success_rate = 1.0 - final_acc
        robustness_score = final_acc / clean_acc if clean_acc > 0 else 0.0

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            perturbation_budget=epsilon,
            sample_count=len(labels),
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": final_acc,
                "epsilon": epsilon,
                "n_iter": n_iter,
                "components": ["apgd-ce", "apgd-dlr", "fab", "square"],
            },
        )


def _square_inline(
    model_fn: Callable,
    x: torch.Tensor,
    labels: torch.Tensor,
    epsilon: float,
    max_queries: int = 2000,
) -> torch.Tensor:
    """Inline Square Attack returning perturbed tensors."""
    import math
    n, c, h, w = x.shape if x.dim() == 4 else (*x.shape, 1, 1)
    if x.dim() != 4:
        return x  # skip non-image inputs

    x_adv = x.clone()
    for _ in range(max_queries // n):
        p = 0.05
        s = max(1, int(round(math.sqrt(p * h * w))))
        for i in range(n):
            r = torch.randint(0, max(1, h - s + 1), (1,)).item()
            c_start = torch.randint(0, max(1, w - s + 1), (1,)).item()
            delta = x_adv[i].clone()
            delta[:, r:r + s, c_start:c_start + s] += torch.zeros(c, s, s).uniform_(-epsilon, epsilon)
            delta = (x[i] + (delta - x[i]).clamp(-epsilon, epsilon)).clamp(0, 1)
            with torch.no_grad():
                if model_fn(delta.unsqueeze(0)).argmax(1).item() != labels[i].item():
                    x_adv[i] = delta
    return x_adv
