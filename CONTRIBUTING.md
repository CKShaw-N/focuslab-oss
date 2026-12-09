# Contributing to FocusLab

Please describe the problem and proposed change before starting a large contribution. Keep changes focused and preserve existing learning records, guardian permissions, and backup compatibility.

## Local checks

Use Node.js 22 or later and install dependencies with `npm ci`. Copy the documented example environment only into a local ignored environment file; never commit credentials.

Before submitting a change, run:

```text
npm run test
npm run typecheck
npm run lint
npm run build
```

Run relevant Playwright tests for browser changes. The AI database acceptance suite uses `npm run test:ai-db` and requires an explicit local `AI_TEST_DATABASE_URL` pointing to the dedicated `focuslab_ai_test` database. It must never target production.

## Pull requests

- Explain user-visible behavior, tests performed, and any unverified behavior.
- Do not include generated build output, local backups, secrets, or personal data.
- Add regression tests for bug fixes and document data migrations.
- Do not silently reset corrupt storage, bypass guardian permissions, or automatically retry paid model calls.
- Include source and license information for any third-party code or assets.

Contributions to project-owned code are submitted under the repository's MIT license. Third-party dependencies and assets retain their own licenses.
