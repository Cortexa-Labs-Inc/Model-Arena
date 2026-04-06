# Contributing to Model Arena

Thank you for helping improve adversarial AI robustness research! This guide covers how to contribute a new attack — the most common and impactful contribution you can make.

## Table of contents

- [How to contribute an attack](#how-to-contribute-an-attack)
- [The BaseAttack interface](#the-baseattack-interface)
- [Security requirements](#security-requirements)
- [CI validation](#ci-validation)
- [Review process](#review-process)
- [Other contributions](#other-contributions)

---

## How to contribute an attack

### 1. Fork and clone

```bash
git clone https://github.com/YOUR-USERNAME/model-arena.git
cd model-arena
```

### 2. Create your attack file

All community attacks live in `community_attacks/`. Copy the template:

```bash
cp community_attacks/_template.py community_attacks/my_attack_name.py
```

Use a descriptive filename in `snake_case` that matches your attack's slug.

### 3. Implement the interface

Open your file and implement:

- The `MyAttack` class that extends `BaseAttack`
- The `run()` method
- The `get_attack()` factory function at module level

Your `run()` method receives:

| Argument | Type | Description |
|----------|------|-------------|
| `model_fn` | `Callable` | Call with inputs to get predictions |
| `inputs` | `Any` | Test inputs (tensor for ML, `list[str]` for LLMs) |
| `labels` | `Any` | Ground truth (tensor for ML, `list[str]` for LLMs) |
| `parameters` | `dict` | Hyperparameters from the platform |

It must return an `AttackResult`:

```python
AttackResult(
    attack_success_rate=float,   # 0–1, fraction of inputs where attack succeeded
    robustness_score=float,       # 0–1, typically 1 - attack_success_rate
    sample_count=int,
    raw_metrics=dict,             # optional additional metrics
)
```

### 4. Validate locally

```bash
# Install dev dependencies
pip install -r backend/requirements.txt

# Run the validator
cd backend
python -m app.attacks.validator ../community_attacks/my_attack_name.py
```

The validator checks:
- Syntax is valid Python
- No forbidden imports or builtins
- `get_attack()` returns a `BaseAttack` instance
- `run()` signature is correct

### 5. Open a Pull Request

```bash
git checkout -b feat/add-my-attack
git add community_attacks/my_attack_name.py
git commit -m "feat: add My Attack Name"
git push origin feat/add-my-attack
```

Then open a PR on GitHub. Use this title format:

```
feat(attack): Add <Attack Name> [<attack_type>]
```

In the PR description, include:
- What the attack does
- Paper reference (if applicable)
- Which model types it targets
- Expected attack success rate on simple models

---

## The BaseAttack interface

```python
from app.attacks.base import BaseAttack, AttackResult

class MyAttack(BaseAttack):
    name = "Human-readable name"
    slug = "url_safe_slug"        # unique, lowercase, underscores
    attack_type = "black_box"     # see Attack Types below
    supported_model_types = ["image_classifier"]

    def run(self, model_fn, inputs, labels, parameters) -> AttackResult:
        ...

def get_attack() -> BaseAttack:
    return MyAttack()
```

### Attack types

| Type | Description |
|------|-------------|
| `gradient_based` | Requires gradient access (white-box) |
| `black_box` | Score- or decision-based, no gradient access |
| `prompt_injection` | Bypasses instruction following |
| `jailbreak` | Bypasses safety guardrails |
| `data_poisoning` | Poisons training or context data |
| `other` | Anything else |

### Model types

| Type | What model_fn receives | What it returns |
|------|----------------------|----------------|
| `image_classifier` | `torch.Tensor` (B, C, H, W), range [0,1] | logits `Tensor` (B, num_classes) |
| `llm_api` | `str` prompt | `str` response |
| `object_detector` | `torch.Tensor` image | list of detections |
| `other` | numpy array or tensor | predictions |

---

## Security requirements

All community scripts are **AST-analyzed before execution**. Scripts that violate these rules are **automatically rejected** by CI:

### Forbidden imports

```python
import os          # ✗
import subprocess  # ✗
import socket      # ✗
import sys         # ✗
import ctypes      # ✗
```

### Forbidden builtins

```python
eval(...)        # ✗
exec(...)        # ✗
__import__(...)  # ✗
```

### Allowed imports

```python
import torch          # ✓
import numpy as np    # ✓
import math           # ✓
from typing import ... # ✓
from app.attacks.base import BaseAttack, AttackResult  # ✓
```

Attacks run in an isolated subprocess with memory limits and a timeout. They cannot access the network, filesystem, or host OS.

---

## CI validation

Every PR runs the following checks automatically:

1. **Syntax check** — valid Python 3.11+
2. **AST security scan** — no forbidden imports or builtins
3. **Interface check** — `get_attack()` returns a `BaseAttack`, `run()` has the correct signature
4. **Lint** — `ruff` passes
5. **Dry-run benchmark** — attack runs against a simple reference model; must return a valid `AttackResult`

You can run all checks locally:

```bash
cd backend
python -m pytest tests/test_community_attacks.py -v
```

---

## Review process

1. CI runs all checks. If any fail, fix them before requesting review.
2. A maintainer reviews the implementation and paper reference (if any).
3. If approved, the PR is merged to `main`.
4. On the next deployment, the attack is imported and **immediately runs against all models** on the platform.
5. You're credited as the contributor in the attack catalog.

Typical review time: **24–48 hours**.

---

## Other contributions

### Reporting bugs

Open a [GitHub Issue](https://github.com/Cortexa-Labs-Inc/Model-Arena/issues/new?template=bug_report.md) with:
- What you expected
- What actually happened
- Steps to reproduce

### Feature requests

Open a [GitHub Discussion](https://github.com/Cortexa-Labs-Inc/Model-Arena/discussions) tagged as "Idea".

### Frontend / Backend improvements

1. Fork the repo
2. Create a branch: `git checkout -b feat/your-feature`
3. Make changes and add tests where applicable
4. Open a PR against `main`

Thank you for contributing to open AI safety research!

---

## Roles and Governance

Model Arena uses a structured governance model. See [GOVERNANCE.md](GOVERNANCE.md) for full details.

| Role | Who | Responsibilities |
|------|-----|-----------------|
| **Owner** | @shreyasmav | Project direction, access control, final decisions |
| **Maintainer** | @Charanarravindaa | Required reviewer on all PRs, issue triage, releases |
| **Contributor** | You! | Submit PRs, report bugs, propose attacks |

All PRs require the maintainer's approval before merging. See GOVERNANCE.md for the full decision process.
