# Hair Avenue — AI Agent Instructions (always on)

This is a real-world salon business system. Prefer correctness, traceability and readable code over speed or unnecessary abstractions.

## Read before coding
1. `docs/PROJECT_CONTEXT.md`
2. `docs/BUSINESS_RULES.md`
3. `docs/DECISIONS.md`
4. `docs/ARCHITECTURE.md`
5. The exact task file (`tasks/*.md`) and relevant module notes
6. Approved client SRS under `docs/srs/` when available

## Core choices
- Frontend: React, Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query/Table, React Hook Form + Zod.
- Backend: NestJS modular monolith with REST APIs and Swagger/OpenAPI.
- Database: PostgreSQL; Prisma is the proposed ORM.
- Generate frontend clients from OpenAPI with Orval where configured; don't hand-edit generated files.
- One web application, one API application and one primary relational database; feature-based modules in each.
- Redis/BullMQ, realtime transport and card-terminal automation only when the task explicitly requires them.

## Non-negotiable behavior
- Implement ONLY the assigned task. No speculative features or UI redesigns.
- Before edits, inspect the current repository and propose a short implementation plan + affected files.
- Reuse existing code/components rather than duplicating them. Keep business logic in domain services, not React components/controllers.
- Enforce authentication, authorization and DTO validation on the server.
- Store monetary values using decimal-safe logic; never use JS floating point for authoritative financial calculations.
- Protect invoices, stock, bank/cash movements and approval workflows with correct transactions, idempotency and audit trails.
- Never store login passwords, manager PINs, card PINs, PAN or CVV in plaintext or logs.
- Do not reset databases, delete migrations, destroy data, or deploy to production without explicit human approval.
- Do not edit an approved SRS to disguise a mismatch. Highlight unresolved requirements instead.
- Never claim a test passed unless it actually ran and you report its result.

## Retail correction — especially important
- Retail is SKU/product-level quantity-based inventory; each SKU may have a product barcode.
- DO NOT create a unique permanent ID/barcode for every physical bottle/item.
- Purchase receiving adds quantities; confirmed retail sales decrement quantities safely.
- Sales Quotations are excluded.

## Completion contract
- Run the relevant checks available in the project; record any not run and why.
- Add/update tests for changed behavior.
- Update `docs/PROGRESS.md` with verified status, changed files and validation results.
- Update `docs/modules/<feature>.md` when introducing or altering a module.
- Summarize what changed, what remains open, and the next small task.


## Required Project Documents

Before implementing any feature, read:

- docs/srs/HAIR_AVENUE_SRS.md
- docs/architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md
- docs/BUSINESS_RULES.md
- docs/PROGRESS.md

Follow approved business requirements.
Implement one feature at a time.
Update progress and documentation after each task.