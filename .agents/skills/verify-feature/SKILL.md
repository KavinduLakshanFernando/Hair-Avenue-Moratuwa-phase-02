---
name: verify-feature
description: "Reviews and verifies an existing Hair Avenue feature against business requirements, security invariants, tests and module documentation without implementing extra scope."
---
# Verify an Existing Feature

1. Read root rules and the relevant task, SRS, business rule and module docs.
2. Inspect actual code and migrations; identify critical invariants, access boundaries and concurrency issues.
3. Check tests and run available suitable commands in a safe environment; avoid touching production data.
4. Verify happy, negative, duplicate/retry and unauthorized paths. For money/stock, test atomicity.
5. Report findings prioritized by risk, pointing to exact files and steps to reproduce.
6. If specifically asked to fix, make only narrow fixes and re-run checks.
7. Update `docs/PROGRESS.md` with evidence. Do not mark verified if necessary tests remain unrun.
