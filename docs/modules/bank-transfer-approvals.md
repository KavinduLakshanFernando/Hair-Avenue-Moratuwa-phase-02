# Hair Avenue — Bank Transfer Payments & Manager Approval Module

## 1. Overview
The Bank Transfer Payments & Manager Approval module provides an authoritative, fraud-resilient, maker-checker financial workflow for handling salon customer bank deposits, online transfers, and slips.

### Core Business Invariants Enforced
1. **No Automatic Confirmation (Pending-First Invariant)**:
   Bank transfer payment collection records a payment record in `PENDING` status. It does **not** decrement the invoice balance and does **not** consider the invoice settled until explicit manager verification.
2. **Zero Physical Cash Drawer Float Impact**:
   Bank transfer payments never generate `CashDrawerMovement` ledger records and never alter the physical cash drawer float.
3. **Strict Maker-Checker Separation Invariant**:
   The user/cashier who initiated or recorded the bank transfer (`payment.createdById`) is forbidden from approving or rejecting the payment (`reviewerId !== payment.createdById`). Attempted self-approval returns `403 Forbidden`.
4. **Private Manager Approval PIN**:
   - Authorized Managers configure a private 4–8 digit numeric approval PIN, distinct from their system login password.
   - Hashed using Argon2id via `PasswordService`. Never stored in plaintext, never logged, never returned in API payloads.
   - 5 consecutive failed PIN attempts trigger a 15-minute lockout (`pinLockedUntil`).
   - Self-service enrollment and change require re-authenticating with the manager's login password.
   - Administrative reset clears the PIN, requiring re-enrollment.
5. **Manager Verification Attestation Requirement**:
   Approval requires an explicit boolean attestation (`bankVerifiedAccountChecked: true`) confirming the manager independently checked the destination bank account portal or official banking statement.
6. **Bank Reference Uniqueness & Duplicate Guard**:
   Each customer bank reference is checked against all `CONFIRMED` and `PENDING` payments on the destination account. Duplicate submissions on the same account fail with `409 Conflict`.
7. **Invoice Void Protection**:
   Invoices with unsettled `PENDING` payments or confirmed payments cannot be voided (`400 Bad Request`).
8. **Evidence Attachment Verification & Private Storage**:
   - Allowed file types: PDF, PNG, JPEG, WebP (max 5MB).
   - Validated against magic bytes (not file extension alone).
   - Stored in private disk storage (`storage/bank-evidence/`).
   - Gated behind `payments.view_bank_evidence` permission.
9. **Sequential Official Receipts**:
   Official receipts (`REC-XXXXX`) are minted sequentially only upon transition to `CONFIRMED`. Rejected payments do not mint receipts.

---

## 2. Architecture & Data Model

### `Payment` Entity Extensions (`payments.prisma`)
- `status`: Added `REJECTED` state to `PaymentStatus` enum.
- `bankAccountId`: Foreign key to `BankAccount`.
- `bankTransferRef`: Unique bank reference per destination account.
- `bankTransferDate`: Recorded customer transfer date.
- `bankVerifiedById`: Foreign key to `UserAccount` (the independent manager).
- `bankVerifiedAt`: Timestamp of verification.
- `bankVerifiedAccountChecked`: Mandatory boolean attestation flag.
- `bankRejectionReason`: Mandatory rejection justification (min 5 characters).
- `evidence`: 1-to-1 relation with `BankTransferEvidence`.

### `ManagerApprovalCredential` Entity (`payments.prisma`)
- `userId`: Foreign key to `UserAccount` (1-to-1).
- `pinHash`: Argon2id hashed approval PIN.
- `failedPinAttempts`: Consecutive failure counter.
- `pinLockedUntil`: Lockout expiration timestamp.
- `lastPinChangedAt`: Timestamp of last enrollment or update.

### `BankTransferEvidence` Entity (`payments.prisma`)
- `paymentId`: Foreign key to `Payment`.
- `storagePath`: Private disk path under `storage/bank-evidence/`.
- `originalName`, `fileSize`, `mimeType`, `uploadedById`.

---

## 3. Dynamic RBAC Permissions

| Permission Name | Category | Description | Roles |
|---|---|---|---|
| `payments.initiate_bank_transfer` | Payments & Settlement | Submit bank transfer payments at POS | `ADMIN`, `MANAGER`, `CASHIER` |
| `payments.read_bank_transfers` | Payments & Settlement | Access the verification queue | `ADMIN`, `MANAGER`, `CASHIER` |
| `payments.review_bank_transfers` | Payments & Settlement | Review bank transfer payment details | `ADMIN`, `MANAGER` |
| `payments.approve_bank_transfer` | Payments & Settlement | Approve bank transfers using private PIN | `ADMIN`, `MANAGER` |
| `payments.reject_bank_transfer` | Payments & Settlement | Reject bank transfers with reason | `ADMIN`, `MANAGER` |
| `payments.view_bank_evidence` | Payments & Settlement | View and download deposit slip evidence | `ADMIN`, `MANAGER`, `CASHIER` |
| `payments.manage_own_approval_pin` | Payments & Settlement | Enroll and change own approval PIN | `ADMIN`, `MANAGER` |
| `payments.manage_pin_reset` | Payments & Settlement | Admin emergency reset of manager PIN | `ADMIN` |

---

## 4. REST Endpoints

### Bank Transfers
- `POST /api/v1/payments/bank-transfer`: Initiate bank transfer in `PENDING` status.
- `POST /api/v1/payments/bank-transfers/:id/evidence`: Securely upload slip evidence (multipart/form-data).
- `GET /api/v1/payments/bank-transfers/:id/evidence`: Stream slip evidence (requires `payments.view_bank_evidence`).
- `GET /api/v1/payments/bank-transfers/pending`: Filterable verification queue with pagination.
- `GET /api/v1/payments/bank-transfers/:id`: Retrieve single bank transfer with audit metadata.
- `POST /api/v1/payments/bank-transfers/:id/approve`: Approve transfer using private PIN and attestation.
- `POST /api/v1/payments/bank-transfers/:id/reject`: Reject transfer with reason and private PIN.

### Manager Approval PIN
- `GET /api/v1/manager-pin/status`: Check current user enrollment and lockout state.
- `POST /api/v1/manager-pin/enroll`: Enroll private PIN with login password re-authentication.
- `POST /api/v1/manager-pin/change`: Change private PIN with login password + current PIN.
- `POST /api/v1/manager-pin/reset/:userId`: Admin reset of manager PIN.

---

## 5. Frontend Components

1. **`PaymentModal.tsx`**:
   - `BANK_TRANSFER` tab for initiating payments.
   - Section bank account dropdown showing masked account numbers.
   - Slip upload support with instant client validation.
   - Split tender history displaying pending verification indicators.
2. **`BankApprovalsPage.tsx`**:
   - Dedicated verification queue view at `/bank-approvals`.
   - Filters: Status tabs (`PENDING`, `CONFIRMED`, `REJECTED`, `ALL`), search, bank account, date range.
   - Summary statistics cards.
   - Approval PIN status pill and action button.
3. **`BankTransferReviewDialog.tsx`**:
   - Verification modal displaying complete customer, section, and bank transfer metadata.
   - Maker-checker separation warning banner if the submitter opens the dialog.
   - Attestation checkbox and masked PIN input for approval.
   - Rejection form with mandatory reason.
4. **`ManagerPinManagementDialog.tsx`**:
   - Self-service enrollment and change of manager approval PIN.
   - Lockout banner if attempts exceeded.

---

## 6. Voucher Sale Bank Transfer Support (Bug Fix 08)
- **Unified Verification Queue**: Paid voucher sales with the `BANK_TRANSFER` payment method insert a `VoucherSalePayment` record with status `PENDING`.
- **Queue Inclusion**: `GET /api/v1/payments/bank-transfers/pending` merges both invoice payments and voucher sale payments.
- **Review & Approval**: Bank approvals page (`BankApprovalsPage`) and `BankTransferReviewDialog` display voucher transfers (referenced as `Voucher #<CODE>`) with customer and bank details.
- **Maker-Checker & PIN Protection**: The cashier who sold the voucher cannot approve the transfer. Approval strictly requires an independent manager with a valid Argon2id Manager PIN and attestation checkbox.
- **Activation Lifecycle**: Upon approval, `VoucherSalePayment.status` transitions to `CONFIRMED` and `Voucher.status` transitions to `ACTIVE` (or `SCHEDULED` if future-dated), with full audit logging in `VoucherAuditEvent`.

