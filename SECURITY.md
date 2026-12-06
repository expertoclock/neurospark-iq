# Security Policy

## Supported versions

NeuroSpark IQ is pre-1.0. Security fixes target the latest `main` and the most recent tagged
release.

## Reporting a vulnerability

Please **do not** open a public issue.

Use GitHub’s private vulnerability reporting:

1. Open the repository’s **Security** tab.
2. Choose **Report a vulnerability**.
3. Include a clear description, reproduction steps, affected version/commit, and impact.

If private reporting is unavailable, contact **[@expertoclock](https://github.com/expertoclock)**
through GitHub and ask for a private channel before sharing details.

## In scope

- Answer-key or item-parameter leakage to the client before an attempt is complete.
- Client-side score forgery that affects persisted results or leaderboards.
- Authentication/cookie tampering, CSRF, or cross-profile access.
- SQL injection, unsafe deserialization, or migration/data-integrity bugs.
- XSS or SVG injection through puzzle data, nicknames, reports, or share cards.
- SSRF through configurable LLM endpoints.
- Prompt-injection paths that cause data exfiltration or unsafe tool use.
- Docker escape, secret exposure, or insecure defaults in the compose stack.
- Dependency vulnerabilities with a realistic exploit path.

## Out of scope

- Theoretical issues with no reproduction path.
- Vulnerabilities in a user-supplied external Ollama/LM Studio endpoint.
- Clinical validity disputes; these are product/scientific issues, not security reports.
- Rate-limit bypass with negligible impact.

## What to expect

- Acknowledgement as soon as practical.
- A private triage thread with questions and a fix plan.
- Credit in the release notes if you want it.

Please give us reasonable time to fix the issue before public disclosure.

## Secrets and data

Never include real `.env` contents, cookies, tokens, database files, model weights, or personal
data in a report. Redact logs. If a secret may have been exposed, rotate it immediately.
