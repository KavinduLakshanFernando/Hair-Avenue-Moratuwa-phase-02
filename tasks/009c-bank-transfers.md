# Task 009C: Bank Transfer Payments, Independent Manager Verification & Private Approval PIN

## Status: DONE_VERIFIED

## Implementation Summary
- **Data Model**:
  - `Payment`: added `bankAccountId`, `bankTransferRef`, `bankTransferDate`, `bankVerifiedById`, `bankVerifiedAt`, `bankVerifiedAccountChecked`, `bankRejectionReason`, and `REJECTED` status.
  - `BankTransferEvidence`: secure private storage for slip attachments.
  - `ManagerApprovalCredential`: private PIN hashed with Argon2id, lockout tracking, failure count.
- **Backend**:
  - `ManagerApprovalPinService`: PIN enrollment, change, Argon2id verification, 15-min lockout after 5 failed attempts.
  - `EvidenceStorageService`: Magic byte validation (PDF, JPEG, PNG, WebP, max 5MB), path traversal defense, private file storage under `storage/bank-evidence/`.
  - `PaymentsService`: Bank transfer initiation in `PENDING` state, transaction advisory locking, maker-checker separation enforcement, independent bank verification attestation, duplicate reference check, sequential receipt generation upon approval, rejection workflow.
  - `ManagerPinController` & `PaymentsController`: Complete REST endpoints with Swagger documentation.
  - Invariant: Zero impact on physical cash drawer float.
  - Invariant: Invoices with pending bank transfers or confirmed payments cannot be voided.
- **Frontend**:
  - `PaymentModal.tsx`: Bank Transfer tab with destination bank account selector, amount input, reference, date, and slip upload.
  - `BankApprovalsPage.tsx`: Dedicated verification queue at `/bank-approvals` with status tabs, search, filters, and metrics.
  - `BankTransferReviewDialog.tsx`: Verification modal with slip preview, maker-checker alert, attestation checkbox, masked PIN, approval, and rejection actions.
  - `ManagerPinManagementDialog.tsx`: Self-service PIN enrollment and change.
  - `Sidebar.tsx` & `router.tsx`: Bank Approvals route guarded by `payments.read_bank_transfers`.
- **Automated Verification**:
  - API Unit Tests: 217 passed (22 suites)
  - API E2E Tests: 179 passed (11 suites, including 26 in `test/bank-transfers.e2e-spec.ts`)
  - Web Unit Tests: 67 passed (12 files, including 7 in `test/bank-transfers.test.tsx`)
  - Web Playwright Smoke: 11 passed (including `e2e/bank-transfers.smoke.spec.ts`)
  - Typecheck, Lint, and Production Build: Clean (0 errors)

