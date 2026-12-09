# Security policy

FocusLab handles learning content and guardian access. Do not include real children's information, passwords, API keys, session tokens, database URLs, or unredacted backups in issues, pull requests, screenshots, or logs.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting feature if it is enabled for this repository. If it is unavailable, open an issue containing only a request for a private reporting channel, without exploit details or sensitive data. Do not publish an active credential or a report containing personal information.

## Deployment precautions

- Never commit real `.env` files, database dumps, AI usage files, or local learning backups.
- Configure production authentication before exposing guardian features. Development mock sessions are not production authentication.
- AI generation is disabled unless explicitly configured. Provider keys stay on the server. Cloud provider rollout is not complete; do not expose unfinished adapters as public proxies.
- Local Ollama access is restricted to the local host. Do not expose your model server to the public internet.
- Review generated learning content before saving or sharing it. AI output is not guaranteed to be accurate or suitable for children.
- Back up browser-local data before clearing site data or moving devices.
- Review database migrations and test them in an isolated environment before production use.

This project is under active development. Passing tests is not a security certification or a guarantee of production readiness.
