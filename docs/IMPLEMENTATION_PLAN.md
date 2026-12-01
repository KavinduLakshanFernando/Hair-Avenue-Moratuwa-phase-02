# Implementation Plan — Small Verifiable Milestones

## Working rhythm
For each task: (1) read docs and code, (2) propose plan, (3) add schema/migration if needed, (4) backend API & tests, (5) generated clients, (6) frontend UI, (7) full workflow tests, (8) update progress/docs.

A phase is not complete merely because pages render. Acceptance criteria and tests must be verified.

| Phase | Modules | Dependency / evidence |
|---|---|---|
| 0 | Repository, tooling, CI, Docker dev, DB migrations, Swagger baseline | Clean builds, migrations, health checks |
| 1 | Authentication, users, roles, employees | Auth and permission tests |
| 2 | Sections, categories, services, customers | CRUD and section validation tests |
| 3 | Banking assignments, card terminals, cash drawer | Cash session + permissions tests |
| 4 | POS invoices, payments, manager transfer approvals | Paid vs pending, mixed tender tests |
| 5 | Products, SKU barcode, quantity stock, suppliers, PO, GRN | Atomic stock movement, partial GRN tests |
| 6 | Retail POS sales, appointments, expense categories and entries | Customer journey + inventory tests |
| 7 | Reports, reconciliation and P&L | Cross-module consistency tests |
| 8 (future) | Payroll, commissions, advances, loans, payslips | Payroll calculation and audit tests |
| 9 (conditional) | Card terminal automation, printer/hardware integrations | Verified provider test devices |

Do NOT create every module at once. Complete a vertical slice (schema + API + UI + tests) per feature. Scope from the approved SRS supersedes an example phase ordering here.

## First tasks
- `tasks/001-project-foundation.md`
- `tasks/002-auth-roles.md`
- `tasks/003-employees.md`
- `tasks/004-sections-services.md`

After those tasks, create detailed briefs for customers, banking/drawer, payments, inventory, purchasing, expenses, reporting, and future payroll using `docs/TASK_TEMPLATE.md`.
