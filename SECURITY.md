# Security Policy

## Supported Versions

Security fixes are applied to the latest state of the `main` branch.

| Version / Branch | Supported |
| --- | --- |
| `main` (latest) | Yes |
| Older commits / forks | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

Instead, please report them privately using one of the following methods:

1. **GitHub Private Vulnerability Reporting** (Preferred): Use the **Security → Advisories → Report a vulnerability** button on this repository to submit a confidential report directly to the maintainers.
2. **Direct Maintainer Contact**: If private advisories are unavailable on a fork, contact the repository owner privately with the subject `[Security] Patchline Vulnerability Report`.

### What to Include

To help us reproduce and resolve the issue quickly, please include:

- A clear description of the vulnerability and its potential impact
- Affected files, API routes, or components
- Step-by-step reproduction instructions or a minimal proof of concept
- Any suggested mitigations or patches, if available

## Response Timeline

- **Acknowledgment**: Within 3 business days of receiving your report
- **Initial Triage & Severity Assessment**: Within 7 business days
- **Remediation & Coordinated Disclosure**: Targeted within 30 days for high/critical issues, coordinated with the reporter before any public advisory

## Security Architecture & Scope

Areas in scope for security reports include:

- **API Input Validation & Access Controls**: Express route handlers under `/api/*`, Zod validation, RBAC guards, and rate-limiting bypasses
- **Filesystem & Persistence Boundaries**: Path confinement and atomic write handling in `src/server/services/workspaceStateStore.ts`
- **Secret Isolation**: Ensuring server-only credentials (`GEMINI_API_KEY`, `HF_TOKEN`, PostgreSQL credentials) are never leaked to the browser, error payloads, or `/api/system/health`
- **Client Rendering & XSS**: Preventing unsafe HTML injection across Markdown/YAML/design doc views and D3 visualizations

## Safe Harbor

We support responsible security research conducted in good faith. As long as you make a good-faith effort to avoid privacy violations, data destruction, and service disruption (such as automated denial-of-service testing against live deployments), we will not pursue legal action against researchers who report vulnerabilities responsibly.
