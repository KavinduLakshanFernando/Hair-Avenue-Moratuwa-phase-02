---
name: implement-feature
description: "Implements one approved Hair Avenue React/NestJS/PostgreSQL feature from a tasks/*.md brief with minimal changes, tests and progress documentation."
---
# Implement One Hair Avenue Feature

1. Read root `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `docs/BUSINESS_RULES.md`, `docs/DECISIONS.md`, and the selected task file.
2. Read approved SRS and actual current repo files for the affected feature; don't assume task examples are implemented.
3. Identify blocking policy decisions; if unresolved, avoid implementing disputed behavior.
4. Provide a short scope summary, changed-file plan, schema/API effects and acceptance-test list.
5. Make the smallest coherent vertical change: DB migration (if needed), NestJS DTO/controller/service/tests, OpenAPI contract, typed API client, React UI/validation and E2E check.
6. Prefer existing UI components and services. No unrelated refactors or new speculative modules.
7. Run available lint/typecheck/unit/integration/E2E/build commands and report exact outcomes. Never say passed if not run.
8. Update `docs/modules/<feature>.md` and `docs/PROGRESS.md` with verification results; record decisions in `docs/DECISIONS.md` only after explicit agreement.
9. Finish with implemented scope, limitations, files changed, tests and next task.
