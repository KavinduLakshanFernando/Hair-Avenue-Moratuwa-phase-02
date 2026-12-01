# Voucher Management Module

## 1. Overview & Architecture
The Voucher Management Module provides end-to-end lifecycle handling for salon gift vouchers and complimentary vouchers within Hair Avenue.
It is integrated with:
- Centralized POS Checkout & Invoicing
- Cash Drawer movements (CASH_IN for paid cash purchases, zero movement for complimentary)
- Customer Master
- Payments & Mixed Tender Settlement Engine
- Audit Events Ledger & Slip Reprint Tracking

## 2. Business Rules & Core Invariants
- **Voucher Types**:
  1. `PAID`: Purchased by clients via Cash, Card, Bank Transfer, or Split. Treated as customer liability until redeemed.
  2. `FREE` (Complimentary): Issued exclusively by authorized management (`voucher.issue_free`). Supports fixed amount discount, percentage discount, or specific service entitlement. Zero cash movement. Mandatory issuance reason.
- **Strict Single-Use Invariant**:
  - Every voucher is strictly **ONE-TIME USE ONLY**.
  - No partial voucher redemption or remaining balance carry-forward.
  - If bill total is lower than voucher face value, the unused balance is permanently forfeited upon settlement, and cashier confirmation is required.
- **Voucher Code & Serial Number Management**:
  - No barcodes or QR codes are generated.
  - Manual serial numbers from preprinted physical voucher books (alphanumeric, 2-32 characters, e.g. `HA-V-1001` or `0123`).
  - Serial numbers are validated for uppercase alphanumeric format (`^[A-Z0-9-]{2,32}$`), normalized, and checked for system-wide uniqueness.
  - Automatic sequential fallback: If no serial number is provided, atomic sequential numeric code starting with a minimum of 4 digits (`0001`, `0002`... `9999`, `10000+`) is allocated atomically via PostgreSQL sequence `voucher_code_seq`.
  - Manual code entry at POS terminal with support for multi-voucher bill settlement.
- **Timezone & Expiry**:
  - Business timezone: `Asia/Colombo` (+05:30).
  - Configurable default validity (default: 90 days, minimum: 1 day, maximum: 730 days).
  - Supports `EXACT_DURATION` and `END_OF_DAY` (23:59:59.999 local Colombo time) expiry policies.
  - Server-side runtime timestamp checks: `now >= validFrom && now < expiresAt`.
- **Multiple Voucher Redemptions & POS Settlement Engine**:
  - Multiple paid or free vouchers can be redeemed against a single invoice via `settlePosMixedTender`.
  - Each voucher in the redemption array acquires its own PostgreSQL transaction-level advisory lock `hashtext('voucher_redeem_' || code)` to prevent double-spending across concurrent terminals.
  - Unspent balances on any applied voucher are permanently forfeited upon invoice settlement with cashier warning and audit records.
  - Cash drawer safety: Voucher redemptions act as tender deductions and produce ZERO movement in the cash drawer. Only actual physical cash received (via cash sale or cash split tender) posts to the cash drawer.
- **Dual Redemption Entry Points**:
  - **Entry Point 1 (POS Page Checkout)**: Cashier enters/applies one or more voucher codes directly during POS checkout.
  - **Entry Point 2 (Voucher Management -> Create Invoice)**: "Create Invoice" button on any active voucher opens `/pos?voucherCode=<CODE>`, automatically launching POS cart with pre-attached voucher code ready for checkout.
  - Both entry points route through the exact same centralized POS mixed-tender settlement engine (`POST /api/v1/payments/mixed-settle`).
- **Bank Transfer Voucher Payment Confirmation**:
  - Paid vouchers purchased via Bank Transfer remain in `PENDING_PAYMENT` status until verified.
  - Manager confirms payment via `POST /api/v1/vouchers/payments/:paymentId/confirm` or through the centralized Bank Approvals queue (`POST /api/v1/payments/bank-transfers/:paymentId/approve`), atomically transitioning the voucher to `ACTIVE` status.
- **Applicable Section Configuration (Bug 07)**:
  - Both Paid and Complimentary voucher issuance dialogs allow selecting specific applicable salon sections (e.g. Gents, Ladies, Weddings, Retail).
  - Leaving all unselected defaults to all salon sections (`All Salon Sections (Gents, Ladies, Weddings, Retail)`).
  - When specific sections are selected, the voucher can only be redeemed within those sections at POS, and only the selected sections are printed on the voucher slip.
- **Cash Tendered & Change Return Live Display (Bug 05)**:
  - When selling a paid voucher using `CASH` payment method, the dialog displays real-time change / balance calculation (`cashTendered - faceValue`).
  - A color-coded banner displays the exact change / balance to return to the client in emerald green, or flags insufficient cash shortfall in amber.
  - Client-side validation prevents submitting the sale if cash tendered is less than the voucher face value.
- **Payments & Settlements Ledger Integration**:
  - Voucher sale payments (`VoucherSalePayment`) route through physical card terminals (`cardTerminalId`), destination bank accounts (`bankAccountId`), and the cash drawer session (`cashDrawerSessionId`).
  - `PaymentsService.getPaymentSettlementsSummary` and `PaymentsService.findPaymentSettlements` unify invoice payments and voucher sale payments so card machine balances, bank accounts, and the collections ledger reflect voucher card and split purchases in real-time.

## 3. Database Schema
Defined in `apps/api/prisma/schema/vouchers.prisma`:
- `Voucher`: Core voucher entity with unique numeric `code`, `type`, `benefitType`, `status`, `faceValue`, `validFrom`, `expiresAt`, `holderCustomerId`.
- `VoucherEligibleSection`: Restricts redemption to specific sections (or all if empty).
- `VoucherSale`: Financial record for purchased vouchers, linking buyer and sale payments.
- `VoucherSalePayment`: Payment records (Cash, Card, Bank Transfer) for voucher sales.
- `VoucherRedemption`: Audit log linking redeemed voucher to the invoice, amount applied, and forfeited amount.
- `VoucherAuditEvent`: Complete audit trail for state transitions, slip prints, extensions, cancellations, blocks.
- `VoucherPolicy`: Configurable policies for default validity days, grace periods, etc.

## 4. API Endpoints
All routes under `/api/v1/vouchers`:
- `GET /`: List & filter vouchers with pagination, status, type, and search.
- `GET /stats`: Real-time KPI summary (active, redeemed, expired, revenue).
- `POST /sell-paid`: Issue paid voucher with cash/card/bank tender.
- `POST /issue-free`: Issue complimentary voucher (requires `voucher.issue_free`).
- `POST /validate`: Pre-redemption validation for POS checkout (verifies status, dates, eligible sections, calculated deduction & forfeiture).
- `GET /:id`: Voucher detail with audit history and redemptions.
- `GET /:id/slip`: Printable slip payload with reprint audit tracking.
- `POST /:id/cancel`: Cancel voucher with audit reason.
- `POST /:id/block`: Block voucher with audit reason.
- `POST /:id/unblock`: Unblock voucher.
- `POST /:id/extend`: Extend validity with audit log.

## 5. POS Checkout Integration
- Integrates into `POSCheckoutPaymentDialog.tsx` and `payments.service.ts` (`settlePosMixedTender`).
- Allows 100% voucher settlements as well as mixed tender (Voucher + Cash/Card/Bank).
- Live validation displays customer warning if the voucher face value exceeds the invoice total.

- **UI Modals & Customer Creation**:
  - `SellPaidVoucherDialog.tsx`: Supports issuing paid vouchers with Cash, Card, Bank Transfer, or Split tender. Allows selecting Walk-in clients or registered customers, searching customers by name/mobile via `CustomerSearch`, or registering new customers inline via nested `CustomerFormDialog` without navigating away from the vouchers workspace.
  - `IssueFreeVoucherDialog.tsx`: Supports complimentary fixed-amount, percentage, or free service vouchers with inline customer registration and selection.
  - `VouchersPage.tsx` Detail Modal (QA Items 09 & 10): Explicitly renders distinct Purchaser and Recipient information. When a voucher is issued to an unregistered walk-in client without a custom purchaser name, the modal explicitly presents "Walk-in client" for Purchaser and "—" for Recipient (when recipient is omitted), avoiding blank purchaser labels or misleading purchaser-as-recipient fallsbacks.
  - `POSCheckoutPaymentDialog.tsx` & Voucher Validation (QA Items 11, 12, 13, 14, 15 & 16): Voucher code input normalizes leading `#` characters, whitespace, and short numeric sequences to ensure that codes entered as `#0001` or `0001` match the database record. When attempting to apply an already-redeemed voucher, the system returns a clear, user-friendly message (`This voucher has already been redeemed [on YYYY-MM-DD]. One-time use only.`); when attempting to apply a blocked voucher, the system displays `This voucher is blocked (Reason: <reason>). Please contact a manager.`; when attempting to apply a cancelled voucher, the system displays `This voucher is cancelled (Reason: <reason>). Please contact a manager.` instead of an unhelpful "Voucher not found" error. Blocking a voucher mandates entering a valid reason on the UI (`VouchersPage.tsx`), disables the confirmation action when reason is blank, and persists `blockedReason` to the database (`blocked_reason` column). Unblocking clears the block reason. Unblocked vouchers can be applied immediately either via the "Create Invoice" action on the vouchers page or by manually entering the code with or without `#` at POS checkout. On the Vouchers management page, the status filter dropdown offers relevant statuses (Active, Redeemed, Pending Payment, Expired, Cancelled, Blocked) without cluttering operators with unnecessary internal states (Scheduled).
  - `VouchersPage.tsx` & `vouchers.service.ts` Search Functionality (QA Item 17): The search input supports searching by voucher code with or without `#` prefix (e.g. `#0001`, `#1`, `0001`), booklet serial numbers, direct recipient name (`recipientName`) and phone (`recipientPhone`), as well as purchaser and recipient customer full names, customer codes, and mobile numbers. The search input features a 300ms debounce to prevent race conditions and excessive API queries, alongside a quick-clear (`X`) button.
  - `IssueFreeVoucherDialog.tsx` & `SellPaidVoucherDialog.tsx` (QA Items 18 & 19): The discount amount input uses `step="any"` to eliminate browser step-validation errors when entering round amounts such as 2000 LKR. Physical voucher serial numbers from the booklet are strictly mandatory on both paid and free vouchers. Auto-generated text ("Optional • Auto-generated if blank") is removed, and requests missing a serial number are rejected on both frontend and backend (`Voucher code / serial number is mandatory. Auto-generation is not permitted.`).
