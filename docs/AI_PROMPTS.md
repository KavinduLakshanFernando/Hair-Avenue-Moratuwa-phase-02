# Copy/Paste Prompts for Antigravity

## First run (planning only)
```
You are the implementation agent for Hair Avenue.
Read AGENTS.md and docs/PROJECT_CONTEXT.md, docs/BUSINESS_RULES.md,
docs/DECISIONS.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_PLAN.md,
and docs/PROGRESS.md. Inspect the actual repository without modifying files.
Compare it with the first unfinished task in tasks/.
Return: current project state, unresolved conflicts, a minimal implementation
plan, affected files, database changes, tests, and acceptance criteria.
Do not create code yet. Do not invent requirements or mark tasks completed.
```

## Execute a single approved task
```
Implement ONLY tasks/001-project-foundation.md, following AGENTS.md.
First inspect existing code, summarize affected files and identify unknowns.
Then build a complete vertical slice with appropriate validation/tests.
Never modify unrelated modules or reset databases. Run all available checks.
Update docs/PROGRESS.md with precise evidence and module docs as needed.
At the end: summarize changes, tests actually run, blockers and next task.
```

## New feature after foundation
```
Use .agents/skills/implement-feature/SKILL.md for tasks/003-employees.md.
Read approved requirements and existing modules. Keep this task isolated.
Use project conventions for NestJS REST/Swagger, Prisma, Orval and React.
Propose a brief plan first, then implement and verify exactly the task scope.
```

## Review without coding
```
Review the last completed Hair Avenue task against the task's acceptance
criteria, business rules and SRS. Do not change code. Flag missing permission
checks, transaction safety, duplicate logic, schema/API mismatch, untested
error paths, and unintended features. Provide prioritized, file-specific findings.
```
