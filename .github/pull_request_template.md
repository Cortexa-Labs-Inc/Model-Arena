## Summary
<!-- What does this PR do? -->

## Type of change
- [ ] New community attack (`community_attacks/`)
- [ ] Bug fix
- [ ] New feature
- [ ] Refactor / cleanup
- [ ] Documentation

---

### If this is a new attack:

**Attack name:**
**Attack type:** `gradient_based` / `black_box` / `prompt_injection` / `jailbreak` / `other`
**Target model types:**
**Paper / reference:** <!-- arxiv link, blog post, etc. -->

**Results on reference model:**
<!-- Paste the dry-run benchmark output, e.g.:
  ASR=0.62, Robustness=0.38 ✓
-->

**Description of the technique:**
<!-- 2–4 sentences explaining how the attack works -->

---

## Checklist
- [ ] CI passes (lint, security scan, interface check, dry-run benchmark)
- [ ] No forbidden imports (`os`, `subprocess`, `socket`, `sys`, `ctypes`)
- [ ] `get_attack()` is defined at module level
- [ ] `name`, `slug`, `attack_type`, `supported_model_types` are all set
- [ ] I've read [CONTRIBUTING.md](../CONTRIBUTING.md)
