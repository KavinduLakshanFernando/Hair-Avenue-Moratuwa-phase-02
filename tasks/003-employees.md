# TASK-003 — Employee Management

**Status:** DONE_VERIFIED  
**Date Completed:** 2026-11-05  
**Depends on:** TASK-002  
**Implementation Report:** `docs/reviews/TASK_003_EMPLOYEES_IMPLEMENTATION_REPORT.md`  
**Module Documentation:** `docs/modules/employees.md`  
**Goal:** Central Employee Master with hairdresser designation, assigned sections, status and optional personal login linkage.

## In scope
- Employee create/list/view/edit/deactivate.
- Employee code, contacts, designation, work sections, employment status/date.
- Associate an employee with user account without creating duplicate employee entities.
- Employee designation/history audit when relevant.
- NestJS CRUD + validation, typed API client, React pages/forms/table.
- Permission restrictions and tests.

## Out of scope
- Payroll, commissions, attendance, leave, salary advances/loans.
- Actual service performance records until the Services/POS integration is ready.

## Acceptance criteria
- An employee can work across multiple sections.
- Hairdresser is an Employee designation (never a separate employee master).
- Employee data loads and changes through protected API; history retains relevant changes.
- Form validation, permission negative tests, E2E create/edit/search path are verified.
