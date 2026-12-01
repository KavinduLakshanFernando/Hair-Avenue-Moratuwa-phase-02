# POS Redesign — Recovery Checkpoint (Phase 1 + 2)

**Created:** 2026-11-17 14:52:44 (local)  
**Backup folder:** `.recovery-backups/20261117-145244-pos-redesign-phase1-2/`

## Pre-change snapshot (backed up files)

| Path (from repo root) |
| --- |
| `apps/web/src/features/pos/components/InvoiceHistoryDialog.tsx` |
| `apps/web/src/features/pos/components/InvoicePrintDialog.tsx` |
| `apps/web/src/features/pos/components/POSBillingModal.tsx` |
| `apps/web/src/features/pos/components/POSCart.tsx` |
| `apps/web/src/features/pos/components/POSCatalogBrowser.tsx` |
| `apps/web/src/features/pos/components/VoidInvoiceDialog.tsx` |
| `apps/web/src/features/pos/pages/InvoicesPage.tsx` |
| `apps/web/src/features/pos/pages/POSPage.tsx` |
| `apps/web/test/pos.test.tsx` |
| `apps/web/e2e/pos.smoke.spec.ts` |

Full tree under `pos-feature/` in this folder mirrors `apps/web/src/features/pos/` before edits.

## Phase 1 — Safe foundation (this session)

- Added `apps/web/src/features/pos/types/posTerminal.ts` (1366×768 target, billing section codes, brand tokens)
- Added `POSTerminalShell.tsx`, `POSTerminalHeader.tsx`, `index.ts`
- Refactored `POSPage.tsx` to use terminal shell + header (no payment/invoice logic changes)

## Phase 2 — Section selection (this session)

- Added `POSSectionSelection.tsx` (Gents / Ladies / Retail cards, live `/sections` API)
- `POSPage`: section picker vs catalog workspace; cart preserved on section change
- `POSCatalogBrowser`: controlled `sectionCode`, `Change Section` back navigation, removed in-catalog section tabs
- Tests: `apps/web/test/pos.test.tsx` (+ section selection case)
- E2E: `apps/web/e2e/pos.smoke.spec.ts` (picker flow)

## Restore pre-change POS (manual)

```powershell
Copy-Item -Recurse -Force ".recovery-backups/20261117-145244-pos-redesign-phase1-2/pos-feature/*" "apps/web/src/features/pos/"
Copy-Item -Force ".recovery-backups/20261117-145244-pos-redesign-phase1-2/pos.test.tsx" "apps/web/test/"
Copy-Item -Force ".recovery-backups/20261117-145244-pos-redesign-phase1-2/pos.smoke.spec.ts" "apps/web/e2e/"
```

## Validation (post-change)

- `apps/web`: `pnpm test:unit test/pos.test.tsx` — **9/9 passed**
- `apps/web`: `pnpm build` — **passed** (tsc + vite)

## Unchanged by design

- Backend APIs, payments, invoices, cash drawer, customer display, employee assignment logic
- `POSBillingModal.tsx`, `POSCart.tsx` business rules (aside from parent wiring)
- Unrelated uncommitted work elsewhere in the monorepo