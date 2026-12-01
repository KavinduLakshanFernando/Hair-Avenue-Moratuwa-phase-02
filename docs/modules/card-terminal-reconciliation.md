# Card Terminal Integration & Daily Reconciliation — Audit (Phase 1)

**Status:** Phases 2–5 delivered (manual Mode A only); Mode B / admin finance hub pending (2026-11-30)  
**Constraint:** Existing POS payment modal UI is **unchanged**; additions are Cash Drawer / Admin only.

## Existing architecture (verified)

| Area | Location | Notes |
|------|-----------|--------|
| Manual card flow | `payments.service.ts` — `initiateCardPayment` → `confirmCardPayment` | PENDING → CONFIRMED; requires `terminalTxnRef` |
| POS mixed/card | `settlePosMixedTender` | Card portion created CONFIRMED with terminal + slip |
| Terminal config | `CardTerminal`, `SectionCardTerminalAssignment` | `settlementBankAccountId` on terminal |
| Payment fields | `Payment` | `cardTerminalId`, `terminalTxnRef`, `cardAuthCode`, `cardLast4`, `cardConfirmedAt`, `bankAccountId` (optional) |
| Cash drawer | Card payments **do not** post cash movements | Only `CASH` sets `cashDrawerSessionId` |
| Settlement API | `getPaymentSettlementsSummary` | Terminal-filtered aggregates exist |
| Integrated ECR | **None** | No provider SDK; manual attestation only |

## Gaps identified

1. **Receiving bank on card payments** — `bankAccountId` not set from terminal settlement account on confirm (fixed in Phase 2).
2. **Session summary card totals** — Card/bank were filtered by `cashDrawerSessionId` (cash-only); card collections showed **0** (fixed in Phase 3).
3. **Section sales report** — Revenue by section existed; **distinct invoice counts** per LADIES/GENTS/WEDDINGS missing (added).
4. **Card by account/terminal** — Not exposed on Cash Drawer daily summary (added).
5. **Card terminal reconciliation entity** — `CardTerminalReconciliation` + Cash Drawer panel (manual batch entry); migration `20261130110000_card_terminal_reconciliation`.
6. **CardPaymentAttempt / ECR** — No attempt state machine; defer Mode B until vendor docs (`manual-card-terminal.provider.ts` stub, not wired).
7. **Admin review UI** — Manager **Resolve / Under review** on session panel; company-wide Admin finance list still missing.

## Hardware integration status

**Mode A (manual):** Production-ready — unchanged UX.  
**Mode B (integrated):** **Not implemented.** `ManualCardTerminalProvider` is the only registered implementation until official ECR documentation is available.

## Permissions

- Cashier: `cash_drawer.read`, `cash_drawer.view_reconciliation` — view/submit card reconciliation.
- Admin review: `cash_drawer.manager_override` — mark UNDER_REVIEW → RESOLVED with audit.

## Tests

- `card-terminal-reconciliation.logic.spec.ts` — mismatch / decimal-safe difference rules.
- `payments.service.spec.ts` (34 tests) — manual card flow unchanged.
- `test/cash-drawer.test.tsx` — SessionDailySummary mocks; 4 pre-existing dashboard/date-range failures unchanged.
- **Hardware:** No vendor ECR tests (Mode B not enabled).