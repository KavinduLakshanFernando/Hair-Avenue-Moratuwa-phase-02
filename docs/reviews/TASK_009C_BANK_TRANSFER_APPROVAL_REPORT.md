# Implementation & Verification Report: TASK-009C — Bank Transfer Payments, Independent Manager Verification & Private Approval PIN

**Status:** DONE_VERIFIED  
**Date:** 2026-11-06  
**Module:** Payments & Settlement (`apps/api/src/modules/payments/`, `apps/web/src/features/payments/`)  
**Database:** PostgreSQL `hair_avenue_dev` (13 applied Prisma migrations)

---

## 1. Executive Summary

TASK-009C has been implemented and verified end-to-end across both backend and frontend applications. The implementation establishes an authoritative, fraud-resilient, maker-checker bank transfer payment settlement system with private Manager Approval PINs, independent bank portal verification attestations, duplicate transfer reference protections, private slip evidence storage, and complete audit logging.

### Verified Core Invariants
- **No Automatic Confirmation (Pending-First)**: Submitting a bank transfer creates a `PENDING` payment. Outstanding invoice balances remain unaffected until explicit manager verification and approval.
- **Zero Cash Drawer Impact**: Bank transfers never touch the cash drawer ledger (`CashDrawerMovement`), avoiding physical cash float distortion.
- **Strict Maker-Checker Separation**: Submitting cashiers cannot approve or reject their own transfers (`payment.createdById !== reviewerId`). Self-approval attempts return `403 Forbidden`.
- **Private Manager Approval PIN**: Each manager holds an Argon2id hashed approval PIN (4-8 digits numeric), separate from their login password. Verification enforces rate-limiting and a 15-minute lockout after 5 consecutive failures.
- **Manager Verification Attestation**: Approval requires mandatory confirmation (`bankVerifiedAccountChecked: true`) attesting that the manager verified the official bank portal or statement.
- **Duplicate Reference Protection**: Re-using the same reference on confirmed or pending payments for the destination bank account is blocked with `409 Conflict`.
- **Void Protection**: Invoices with confirmed payments or pending bank transfers cannot be voided (`400 Bad Request`).
- **Private Evidence Storage**: Uploaded deposit slips (PDF, PNG, JPEG, WebP up to 5MB) are verified via magic bytes, stored outside public web roots (`storage/bank-evidence/`), and served only to authorized users.

---

## 2. Changes Summary

### 2.1 Backend (`apps/api/`)
1. **Prisma Schema & Migrations (`prisma/schema/`)**:
   - `payments.prisma`:
     - Added `REJECTED` to `PaymentStatus` enum.
     - Added fields to `Payment`: `bankAccountId`, `bankTransferRef`, `bankTransferDate`, `bankVerifiedById`, `bankVerifiedAt`, `bankVerifiedAccountChecked`, `bankRejectionReason`.
     - Defined `BankTransferEvidence` and `ManagerApprovalCredential` models.
   - `auth.prisma` & `banking-payment-routing.prisma`: Added reciprocal relations.
   - Applied migration: `20261106102939_bank_transfer_payments_and_manager_approval_pin`.
2. **Dynamic RBAC & Seed (`src/common/constants/permissions.catalog.ts`, `prisma/seed.ts`)**:
   - Registered 8 permissions under `'Payments & Settlement'`.
   - Seeded role assignments: `ADMIN` (all 8), `MANAGER` (7), `CASHIER` (3).
3. **Domain Services & Controllers (`src/modules/payments/`)**:
   - `ManagerApprovalPinService`: Argon2id hashing, rate limiting, 15-min lockout, password re-authentication, audit trail.
   - `EvidenceStorageService`: Magic byte inspection, 5MB size guard, path traversal protection, private storage.
   - `PaymentsService`: Added `initiateBankTransfer`, `uploadBankTransferEvidence`, `getBankTransferEvidence`, `getPendingBankTransfers`, `getBankTransferById`, `approveBankTransfer`, `rejectBankTransfer`.
   - `ManagerPinController`: Dedicated REST endpoints with OpenAPI documentation.
   - `InvoicesService.voidInvoice`: Enhanced invariant check blocking invoices with unresolved `PENDING` payments.
4. **Backend Automated Tests**:
   - `manager-approval-pin.service.spec.ts` (10 tests).
   - `evidence-storage.service.spec.ts` (5 tests).
   - `payments.service.spec.ts` (24 tests).
   - `invoices.service.spec.ts` (17 tests).
   - `test/bank-transfers.e2e-spec.ts` (26 integration tests).

### 2.2 Frontend (`apps/web/`)
1. **Generated Client**: Regenerated Orval hooks and models from updated `openapi.json`.
2. **Components**:
   - `PaymentModal.tsx`: Added `BANK_TRANSFER` tab with destination bank account selector, transfer reference, date, and slip upload. Enhanced split tender history table with bank transfer indicators.
   - `BankApprovalsPage.tsx`: Dedicated verification queue page at `/bank-approvals` with status tabs, search, bank account filter, date range, summary cards, and PIN status pill.
   - `BankTransferReviewDialog.tsx`: Verification modal with slip preview, maker-checker enforcement banner, attestation checkbox, masked PIN input, approval, and rejection actions.
   - `ManagerPinManagementDialog.tsx`: Modal for enrollment and change of private PIN with password re-authentication.
3. **Routing & Navigation**:
   - Registered `/bank-approvals` in `router.tsx` guarded by `payments.read_bank_transfers`.
   - Added `Bank Approvals` link in `Sidebar.tsx`.
4. **Frontend Automated Tests**:
   - `test/bank-transfers.test.tsx` (7 Vitest component tests).
   - `e2e/bank-transfers.smoke.spec.ts` (Playwright E2E browser smoke test).

---

## 3. Test Verification Results

| Test Category | Suite / File | Test Count | Result |
|---|---|---|---|
| **API Unit Tests** | `apps/api/src/**/*.spec.ts` (22 suites) | **217 tests** | **PASS (100%)** |
| **API E2E Tests** | `apps/api/test/**/*.e2e-spec.ts` (11 suites) | **179 tests** | **PASS (100%)** |
| - *Bank Transfers E2E* | `apps/api/test/bank-transfers.e2e-spec.ts` | 26 tests | PASS |
| **Web Unit Tests** | `apps/web/test/**/*.test.tsx` (12 files) | **67 tests** | **PASS (100%)** |
| - *Bank Transfers Web* | `apps/web/test/bank-transfers.test.tsx` | 7 tests | PASS |
| **Playwright Smoke** | `apps/web/e2e/**/*.smoke.spec.ts` (11 specs) | **11 tests** | **PASS (100%)** |
| - *Bank Transfers E2E* | `apps/web/e2e/bank-transfers.smoke.spec.ts` | 1 test | PASS |
| **TypeScript Check** | `pnpm typecheck` (both workspaces) | Clean | **PASS (0 errors)** |
| **Production Build** | `pnpm build` (both workspaces) | Clean | **PASS (0 errors)** |
| **ESLint Check** | `pnpm lint` (both workspaces) | 0 errors | **PASS** |

---

## 4. Invariant Verification Matrix

| Invariant | Test Evidence |
|---|---|
| Zero Cash Drawer Impact | `Invariant: Pending bank transfer does NOT create CashDrawerMovement` & `Approved bank transfer does NOT modify physical cash drawer` (PASS in `bank-transfers.e2e-spec.ts`) |
| No Premature Balance Decrement | `Invariant: Pending bank transfer does NOT affect invoice confirmed paid amount` (PASS in `bank-transfers.e2e-spec.ts`) |
| Strict Maker-Checker | Submitter cannot approve (`403 Forbidden`) & submitter cannot reject (`403 Forbidden`) (PASS in `bank-transfers.e2e-spec.ts` and `bank-transfers.test.tsx`) |
| Private PIN Lockout | 15-minute lockout triggered after 5 failed attempts (PASS in `manager-approval-pin.service.spec.ts` and `bank-transfers.e2e-spec.ts`) |
| Attestation Required | Missing attestation rejected with `400 Bad Request` (PASS in `bank-transfers.e2e-spec.ts`) |
| Duplicate Reference Blocked | Second transfer with same reference rejected with `409 Conflict` (PASS in `bank-transfers.e2e-spec.ts`) |
| Void Protection | Invoices with pending or confirmed payments cannot be voided (`400 Bad Request`) (PASS in `bank-transfers.e2e-spec.ts`) |
| Private File Security | Non-permitted users receive `403 Forbidden` accessing evidence stream (PASS in `bank-transfers.e2e-spec.ts`) |

---

## 5. Scope Boundary Compliance

- No speculative customer-facing booking portals were introduced.
- No refund logic or retail product inventory was implemented.
- No external banking APIs (Open Banking / Direct Bank Webhooks) were introduced; verification relies strictly on authorized internal manager portal checking with audit attestation.

