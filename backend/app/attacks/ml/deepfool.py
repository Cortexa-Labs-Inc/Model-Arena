"""
DeepFool (Moosavi-Dezfouni et al., 2016).
Finds the MINIMUM-norm perturbation to cross the nearest decision boundary
by iteratively linearizing the classifier around the current point.

Paper: https://arxiv.org/abs/1511.04599
"""
from typing import Any, Callable

import torch

from app.attacks.base import AttackResult, BaseAttack


class DeepFool(BaseAttack):
    """
    DeepFool: iterative linearisation attack.
    Produces minimal L2 perturbations — useful for measuring how close
    a sample is to the decision boundary.
    """
    name = "DeepFool"
    slug = "deepfool"
    attack_type = "gradient_based"
    supported_model_types = ["image_classifier", "text_classifier"]

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        max_iter: int = int(parameters.get("max_iter", 50))
        overshoot: float = float(parameters.get("overshoot", 0.02))
        num_classes: int = int(parameters.get("num_classes", 10))

        if not isinstance(inputs, torch.Tensor):
            inputs = torch.tensor(inputs, dtype=torch.float32)
        if not isinstance(labels, torch.Tensor):
            labels = torch.tensor(labels, dtype=torch.long)

        n = inputs.shape[0]
        x_adv = inputs.clone()
        total_l2 = 0.0
        successes = 0

        with torch.no_grad():
            clean_preds = model_fn(inputs).argmax(1)
            clean_acc = (clean_preds == labels).float().mean().item()

        for i in range(n):
            xi = inputs[i:i+1].clone().detach()
            yi = labels[i].item()
            xi_adv = xi.clone()

            for _ in range(max_iter):
                xi_adv.requires_grad_(True)
                logits = model_fn(xi_adv)

                pred = logits.argmax(1).item()
                if pred != yi:
                    break  # already misclassified

                # Compute gradients for all classes (numerator of DeepFool formula)
                grads = []
                for k in range(min(num_classes, logits.shape[1])):
                    if k == yi:
                        grads.append(None)
                        continue
                    logits[0, k].backward(retain_graph=True)
                    grads.append(xi_adv.grad.clone().detach())
                    xi_adv.grad = None

                # Find class with minimum |f_k - f_yi| / ||w_k - w_yi||
                grad_correct = None
                logits_correct = logits[0, yi].item()
                logits_np = logits.detach()

                best_pert = None
                best_dist = float("inf")

                for k in range(min(num_classes, logits.shape[1])):
                    if k == yi or grads[k] is None:
                        continue
                    # Gradient w.r.t. correct class
                    if grad_correct is None:
                        logits[0, yi].backward(retain_graph=True)
                        grad_correct = xi_adv.grad.clone().detach()
                        xi_adv.grad = None

                    w_k = grads[k] - grad_correct
                    f_k = (logits_np[0, k] - logits_np[0, yi]).item()
                    pert_k = abs(f_k) / (w_k.norm().item() + 1e-8)

                    if pert_k < best_dist:
                        best_dist = pert_k
                        best_pert = (abs(f_k) / (w_k.norm() ** 2 + 1e-8)) * w_k

                if best_pert is None:
                    break

                with torch.no_grad():
                    xi_adv = (xi_adv.detach() + (1 + overshoot) * best_pert).clamp(0, 1)

            # Record result
            with torch.no_grad():
                l2_dist = (xi_adv - xi).norm().item()
                total_l2 += l2_dist
                final_pred = model_fn(xi_adv).argmax(1).item()
                if final_pred != yi:
                    successes += 1

            x_adv[i] = xi_adv.squeeze(0)

        final_acc = (n - successes) / n
        attack_success_rate = successes / n
        robustness_score = final_acc / clean_acc if clean_acc > 0 else 0.0
        mean_l2 = total_l2 / n

        return AttackResult(
            attack_success_rate=round(attack_success_rate, 4),
            robustness_score=round(robustness_score, 4),
            clean_accuracy=round(clean_acc, 4),
            sample_count=n,
            raw_metrics={
                "clean_accuracy": clean_acc,
                "adversarial_accuracy": final_acc,
                "mean_l2_perturbation": round(mean_l2, 4),
                "max_iter": max_iter,
                "overshoot": overshoot,
            },
        )
