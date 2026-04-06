# Governance

Model Arena is maintained by [Cortexa Labs](https://github.com/Cortexa-Labs-Inc). This document describes how decisions are made and how contributors can participate.

## Roles

### Owner

**@shreyasmav** (Cortexa Labs)

- Final authority on project direction, roadmap, and releases
- Manages repository access and organizational settings
- Veto power on any change

### Maintainer

**@Charanarravindaa** (Cortexa Labs)

- Reviews and merges all pull requests (required reviewer via CODEOWNERS)
- Triages issues and manages labels
- Manages release process and deployment
- Can approve or request changes on any PR

### Contributor

Anyone who submits pull requests, reports bugs, or proposes attacks. Current contributors:

- **@CharlesSS07** (community contributor)

## Decision Process

1. **Propose**: open an issue or pull request describing the change.
2. **Discuss**: maintainers and contributors provide feedback.
3. **Review**: the maintainer reviews and approves (or requests changes).
4. **Merge**: once approved and CI passes, the maintainer merges.

For significant changes (new architecture, breaking API changes, new integrations), the owner makes the final call.

## Attack Contributions

Attack PRs follow the process in [CONTRIBUTING.md](CONTRIBUTING.md). Acceptance criteria:

- Passes all CI checks (AST security scan, interface validation, lint, dry-run)
- Implements a published or well-documented attack technique
- Targets at least one supported model type
- Includes a paper reference where applicable
- Does not duplicate an existing attack without meaningful improvement

## Becoming a Contributor

1. Fork the repo and submit a pull request.
2. Follow the contribution guidelines in [CONTRIBUTING.md](CONTRIBUTING.md).
3. After your first merged PR, you may be invited as a collaborator with Write access.

## Code of Conduct

All participants must follow our [Code of Conduct](CODE_OF_CONDUCT.md).
