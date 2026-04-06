# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Model Arena, please report it responsibly. **Do not open a public GitHub issue.**

Email **shreyas@cortexa-labs.ai** with:

- A description of the vulnerability
- Steps to reproduce it
- The potential impact
- Any suggested fixes (optional)

## Response Timeline

- **Acknowledgment**: within 48 hours
- **Initial assessment**: within 7 days
- **Fix or mitigation**: within 90 days (coordinated disclosure)

We will credit reporters in the security advisory unless they prefer to remain anonymous.

## Scope

The following areas are in scope:

| Area | Examples |
|------|---------|
| Attack sandbox | Escaping the isolated subprocess, bypassing AST validation, accessing host resources |
| Backend API | Authentication bypass, injection, unauthorized data access |
| Frontend | XSS, CSRF, sensitive data exposure |
| CI/CD | Workflow injection, secret exfiltration |
| Dependencies | Known CVEs in pinned dependencies |

## Out of Scope

- Denial of service via high-volume requests (rate limiting is expected)
- Social engineering of maintainers
- Vulnerabilities in third-party services we integrate with (report those to the service directly)

## Supported Versions

Only the latest version on `main` is actively supported with security updates.
