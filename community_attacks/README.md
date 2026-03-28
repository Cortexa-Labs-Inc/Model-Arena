# Community Attacks

This directory contains community-contributed adversarial attacks.

## How to add an attack

1. Copy `_template.py` to `your_attack_name.py`
2. Implement the `BaseAttack` interface (see template for full docs)
3. Open a Pull Request

The full contributing guide is at [CONTRIBUTING.md](../CONTRIBUTING.md).

## Accepted attacks

| File | Name | Type | Author |
|------|------|------|--------|
| *(none yet — be the first!)* | | | |

## Automatic validation

Every PR runs:
- AST security scan (no dangerous imports)
- Interface conformance check
- Dry-run benchmark against a reference model

Attacks that pass CI and maintainer review are automatically deployed to the live platform.
