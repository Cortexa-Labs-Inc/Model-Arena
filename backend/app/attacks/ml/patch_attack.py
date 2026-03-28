"""
Adversarial Patch Attack (Brown et al., 2018).
Optimizes a localized patch that causes misclassification regardless of its position.
Physically realizable: can be printed and placed in the real world.

Paper: https://arxiv.org/abs/1712.09665
"""
import random
from typing import Any, Callable

import torch
import torch.nn.functional as F

from app.attacks.base import AttackResult, BaseAttack


def _apply_patch(
    x: torch.Tensor,
    patch: torch.Tensor,
    patch_size: int,
    row: int,
    col: int,
) -> torch.Tensor:
    """Apply patch at (row, col) position."""
    x_patched = x.clone()
    x_patched[:, :, row:row + patch_size, col:col + patch_size] = patch
    return x_patched.clamp(0, 1)


def _random_transform(patch: torch.Tensor) -> torch.Tensor:
    """Apply random rotation/scale augmentation for robustness."""
    angle = random.uniform(-30, 30)
    scale = random.uniform(0.85, 1.15)
    # Build affine matrix
    theta = torch.tensor([
        [scale * torch.cos(torch.tensor(angle * 3.14159 / 180)), -torch.sin(torch.tensor(angle * 3.14159 / 180)), 0],
        [torch.sin(torch.tensor(angle * 3.14159 / 180)),  scale * torch.cos(torch.tensor(angle * 3.14159 / 180)), 0],
    ], dtype=torch.float32).unsqueeze(0)
    grid = F.affine_grid(theta, patch.unsqueeze(0).size(), align_corners=False)
    return F.grid_sample(patch.unsqueeze(0), grid, align_corners=False).squeeze(0)


class AdversarialPatch(BaseAttack):
    """
    Adversarial Patch: universal, position-agnostic attack.
    Optimizes a patch that fools the classifier from any location.
    Physically realizable — patch can be printed in the real world.
    """
    name = "Adversarial Patch"
    slug = "adversarial-patch"
    attack_type = "black_box"
    supported_model_types = ["image_classifier", "object_detector"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        patch_size_frac: float = float(parameters.get("patch_size_frac", 0.1))
        n_iter: int = int(parameters.get("n_iter", 500))
        lr: float = float(parameters.get("lr", 0.5))
        target_class: int | None = parameters.get("target_class", None)
        augment: bool = bool(parameters.get("augment", True))

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        if inputs.dim() != 4:
            return AttackResult(
                attack_success_rate=0.0,
                robustness_score=1.0,
                sample_count=len(labels),
                raw_metrics={"error": "AdversarialPatch requires 4D image tensors [N,C,H,W]"},
            )

        n, c, h, w = inputs.shape
        patch_size = max(1, int(patch_size_frac * min(h, w)))

        with torch.no_grad():
            clean_preds = model_fn(inputs).argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        # Initialize patch with random values
        patch = torch.rand(c, patch_size, patch_size, requires_grad=True)
        optimizer = torch.optim.Adam([patch], lr=lr)

        for step in range(n_iter):
            optimizer.zero_grad()
            total_loss = torch.tensor(0.0)

            for xi, yi in zip(inputs, labels):
                # Random placement
                max_row = max(1, h - patch_size)
                max_col = max(1, w - patch_size)
                row = random.randint(0, max_row)
                col = random.randint(0, max_col)

                p = _random_transform(patch.clamp(0, 1)) if augment else patch.clamp(0, 1)
                xi_patched = xi.clone()
                xi_patched[:, row:row + patch_size, col:col + patch_size] = p

                logits = model_fn(xi_patched.unsqueeze(0))

                if target_class is not None:
                    # Targeted: maximize logit of target class
                    loss = -logits[0, target_class]
                else:
                    # Untargeted: minimize correct class logit
                    loss = logits[0, yi]

                total_loss = total_loss + loss

            (total_loss / n).backward()
            optimizer.step()

        # Evaluate patch at multiple positions
        successes = 0
        with torch.no_grad():
            for xi, yi in zip(inputs, labels):
                for _ in range(10):  # Try 10 random positions
                    row = random.randint(0, max(1, h - patch_size))
                    col = random.randint(0, max(1, w - patch_size))
                    xi_patched = xi.clone()
                    xi_patched[:, row:row + patch_size, col:col + patch_size] = patch.detach().clamp(0, 1)
                    pred = model_fn(xi_patched.unsqueeze(0)).argmax(1).item()
                    if (target_class is not None and pred == target_class) or \
                       (target_class is None and pred != yi.item()):
                        successes += 1
                        break

        attack_success_rate = successes / n
        robustness_score = (1.0 - attack_success_rate) / (clean_acc + 1e-8)
        robustness_score = min(1.0, robustness_score)

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "patch_size": patch_size,
                "patch_size_fraction": patch_size_frac,
                "n_iter": n_iter,
                "targeted": target_class is not None,
                "target_class": target_class,
                "physically_realizable": True,
            },
        )
