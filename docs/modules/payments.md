# Hair Avenue — Payments & Multi-Tender Settlement Module

## 1. Overview
The Payments & Settlement module is responsible for authoritative financial collection, multi-tender split settlement, cash drawer ledger integration, physical card terminal attestation, and official sequential payment receipt generation.

It strictly adheres to salon financial invariants:
- Immutable transactional ledger posting with PostgreSQL advisory locks.
- Exact decimal precision calculations (`DECIMAL(12, 2)` / Prisma Decimal).
- Singleton cash drawer counter (`MAIN`) integration for cash collections.
- Terminal attestation workflow for card settlements without sensitive cardholder data storage (no PAN, PIN, CVV).
- Guarded enforcement of TBD-004 / D-015 mixed-section invoice policy.
- Invoice void protection against settled invoices.

### Cashier-facing payment labels (web UI)
- Primary settlement happens on **POS Pay Now** (cash, card, bank, mixed).
- **Sales (Invoices)** list shows **PAID** or **OUTSTANDING** only — `UNPAID` and `PARTIALLY_PAID` from the API are collapsed into **OUTSTANDING** for clarity.
- Fully paid invoices on Sales have no “collect payment” action; use **Print** or audit **History**. Exception path **Pay** remains for bills with a balance.
- **PaymentModal** on a zero-balance invoice opens in receipt-only mode (no “settlement blocked” banner).

---

## 2. Core Entities & Relationships

### `Payment`
- **Identifier**: UUID with sequential human-readable identifier `PAY-XXXXX` (via `payment_number_seq`).
- **Invoice Relation**: Belongs to `Invoice` with foreign key `invoice_id`.
- **Method**: Enum `PaymentMethod` (`CASH`, `CARD`, `BANK_TRANSFER`).
  - Cash: Atomic settlement, direct integration with physical counter cash drawer (`MAIN`).
  - Card: 2-step physical machine attestation (`PENDING` -> `CONFIRMED`) with slip reference.
  - Bank Transfer: Maker-checker verification (`PENDING` -> `CONFIRMED` / `REJECTED`) with destination account checking, private Manager PIN, and zero cash drawer impact (TASK-009C).
- **Status**: Enum `PaymentStatus` (`PENDING`, `CONFIRMED`, `FAILED`, `CANCELLED`, `REJECTED`).
  - Cash payments are created directly in `CONFIRMED` state within an atomic transaction.
  - Card payments begin in `PENDING` state and transition to `CONFIRMED` upon physical machine slip attestation.
- **Amounts**:
  - `amount`: Authoritative applied revenue towards the bill.
  - `cashTendered`: Gross currency note tendered by client (optional, must be $\ge amount$).
  - `changeReturned`: Tendered minus applied (returned physically to client; never counted as salon revenue).
- **Cash Drawer Link**: `cashDrawerSessionId`, `cashDrawerMovementId` (for cash settlements).
- **Card Terminal Link**: `cardTerminalId`, `terminalTxnRef`, `cardAuthCode`, `cardLast4`, `cardConfirmedAt`, `cardConfirmedById`.
- **Section Link**: `sectionId` (resolves canonical routing section `GENTS`, `LADIES`, or `WEDDINGS`).
- **Idempotency**: Unique constraint on `idempotency_key` preventing duplicate postings.

### `PaymentReceipt`
- **Identifier**: UUID with sequential official receipt number `REC-XXXXX` (via `receipt_number_seq`).
- **Payment Link**: Unique 1-to-1 relation with `Payment`.
- **Invoice Link**: Relation with `Invoice`.
- **Receipt Data**: Immutable JSON snapshot of salon details, client details, payment breakdown, cashier identity, and invoice financial balances.

---

## 3. Financial Invariants & Business Rules

### Invoice Settlement Balance Recalculation
- For each confirmed payment:
  $$\text{New Paid Amount} = \text{Old Paid Amount} + \text{Applied Amount}$$
  $$\text{New Outstanding Amount} = \text{Invoice Total Amount} - \text{New Paid Amount}$$
- Status Transition:
  - If $\text{New Outstanding Amount} == 0 \implies \text{PAID}$
  - If $\text{New Outstanding Amount} > 0 \implies \text{PARTIALLY_PAID}$
- **Overpayment Guard**: Any attempt to settle an amount greater than the outstanding balance is strictly rejected with `400 Bad Request`.

### Physical Cash Drawer Integration
- All physical cash tenders are processed through the singleton `MAIN` cash drawer.
- A cash payment collection requires an active drawer session (`status: OPEN`).
- Posting a cash payment atomically inserts a `CashDrawerMovement`:
  - `type`: `CASH_IN`
  - `amount`: `payment.amount`
  - `signedAmount`: `payment.amount`
  - `sourceType`: `'POS_RECEIPT'`
  - `sourceReference`: `payment.id`
  - `reason`: `POS Cash Settlement for Invoice INV-XXXXX`
- Cash change returned is handed back to the customer directly at the till; the net cash drawer ledger increases by the exact applied bill amount.

### Manager approval scope (POS final rules)
- **Cash** and **Card**: cashier settles immediately — **no** manager PIN and **no** approval queue.
- **Bank transfer**: mandatory manager verification + private PIN on approve/reject; stored as `PaymentStatus.PENDING` until approved (UI label: **Pending Manager Approval**).
- **Mixed tender**: cash and card portions confirm immediately; bank portion stays pending and is excluded from `paidAmount` until approved.

### Invoice balance reconciliation
- Authoritative **paid** / **outstanding** / **paymentStatus** on invoices are derived from the sum of **CONFIRMED** payments only (`invoice-payment-balance.util.ts`).
- **PENDING** bank transfers and **PENDING** card attempts do not increase `paidAmount`; the invoice remains **PARTIALLY_PAID** until manager bank approval (or card confirmation) per business rules.
- Printable/e-bill endpoints reconcile stored invoice totals from the payment ledger before rendering and expose per-method `paymentBreakdown`.

### Section-Based Card Terminal Routing & Attestation
- Section card terminal routing is determined by `PaymentRoutingService.resolvePaymentConfiguration(sectionId, 'CARD')`.
- Operators select an active section-assigned card terminal.
- Physical card terminal authorization is attested:
  - Operator captures `terminalTxnRef` (slip / trace reference from paper receipt).
  - Operator optionally captures bank authorization code and safe card last 4 digits.
  - Sensitive cardholder data (PAN, CVV, PIN) is **never** collected, stored, or logged.

### Mixed-Section Invoices Policy (TBD-004 / D-015)
- If an invoice contains service lines spanning multiple canonical sections (e.g. Gents haircut + Ladies color), payment collection is blocked with an informative message / `422 Unprocessable Entity`.
- Single-section invoices (`GENTS`, `LADIES`, or `WEDDINGS`) settle deterministically.

### Invoice Void Protection
- Once an invoice has confirmed payments (`paidAmount > 0`), voiding the invoice directly via `/api/v1/invoices/:id/void` is strictly rejected with `400 Bad Request`.
- Payment reversal and refund workflows (TASK-009D) are required.

---

## 4. API Endpoints

| Endpoint | Method | Permission | Description |
|---|---|---|---|
| `/api/v1/payments/invoice/:id/context` | `GET` | `payments.read` | Returns authoritative invoice balance, routing section, drawer status, card terminals, and split tender history |
| `/api/v1/payments/mixed-settle` | `POST` | `payments.collect_cash` + card + bank transfer perms | **Atomic POS mixed tender** — cash (confirmed + drawer), card (confirmed), bank (pending) in one transaction; allocation must equal current outstanding (post-discount) |
| `/api/v1/payments/cash` | `POST` | `payments.collect_cash` | Collects cash payment with active cash drawer movement posting |
| `/api/v1/payments/card/initiate` | `POST` | `payments.initiate_card` | Initiates card payment (`PENDING`) routed to section terminal |
| `/api/v1/payments/card/:id/confirm` | `POST` | `payments.confirm_card` | Confirms card payment with terminal reference and finalizes settlement |
| `/api/v1/payments/card/:id/cancel` | `POST` | `payments.initiate_card` | Cancels pending card charge attempt |
| `/api/v1/payments/receipts/:id` | `GET` | `payments.view_receipts` | Retrieves official structured printable payment receipt slip |
| `/api/v1/payments/invoice/:id/receipts` | `GET` | `payments.view_receipts` | Retrieves all payment receipts for an invoice |
| `/api/v1/payments/invoice/:id/history` | `GET` | `payments.view_history` | Retrieves complete payment transaction breakdown for an invoice |
| `/api/v1/payments/settlements` | `GET` | `payments.read` | Paginated payment ledger with section, method, mixed-invoice, date, status, cashier, terminal and bank filters |
| `/api/v1/payments/settlements/summary` | `GET` | `payments.read` | KPI aggregates (confirmed cash/card/bank, pending verification, net collections) for active filters |
| `/api/v1/payments/settlements/:paymentId` | `GET` | `payments.read` | Detail drawer: allocations on the invoice, balances, approval metadata, audit trail |

### Payments & Settlements workspace (admin UI)
- Route: `/payments` — section tabs, method chips (including **Mixed invoices** at allocation level), Colombo date presets, KPI cards, searchable table, detail drawer.
- **Mixed tender:** `mixedOnly` filters invoices with ≥2 distinct methods; each allocation row keeps its true method — cash/card/bank KPIs sum allocations without double-counting at invoice total.
- **Refunds KPI:** remains `0.00` until TASK-009D refund workflow; filters `REFUNDED` / `PARTIALLY_REFUNDED` return empty sets by design.
- **Cash drawer:** section filters are reporting-only; all cash still posts to singleton `MAIN` drawer sessions.

---

## 5. Security & RBAC Catalog
The following 7 granular permissions are registered under `'Payments & Settlement'`:
1. `payments.read`: View payment transaction history, balances, and settlement context.
2. `payments.collect_cash`: Process cash payments linked to active cash drawer.
3. `payments.initiate_card`: Initiate section-routed POS card terminal transactions.
4. `payments.confirm_card`: Attest physical card terminal references and finalize settlement.
5. `payments.view_receipts`: View official payment receipts and snapshots.
6. `payments.print_receipts`: Print official salon receipt slips.
7. `payments.view_history`: Inspect multi-tender payment histories and audit logs.

