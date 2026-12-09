# FocusLab

FocusLab is a modular practice platform for children and their caregivers. It includes Schulte tables, arithmetic practice, flashcards and memory exercises, with parent controls for what appears in the learner workspace. It is an educational practice tool, not a clinical assessment or treatment.

## Run locally

Requirements: Node.js 22+, npm and PostgreSQL for database-backed features. Start with the documented sample environment, never production credentials or real learner data.

1. Run npm ci.
2. Copy .env.example to .env.local and configure a disposable local database for database-backed features.
3. Follow DEPLOYMENT.md for database setup and migration.
4. Run npm run dev.

AI features are optional and require separate configuration; the repository includes no API keys. Use synthetic data when testing or sharing examples.

## Contribute

See CONTRIBUTING.md, TESTING.md and SECURITY.md.

Original FocusLab code is MIT-licensed. Dependencies and third-party assets retain their own terms. This public snapshot does not include the private repository history, deployment credentials, internal design audit or learner data.
