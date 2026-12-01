---
title: "Hair Avenue Salon Management System"
subtitle: "Software Requirements Specification (SRS)"
version: "2.0 - Consolidated Working Baseline"
date: "2026-11-05"
status: "For client review and implementation planning"
audience: "Salon stakeholders, product owner, QA, implementation team"
---

# Hair Avenue Salon Management System

**Document:** Software Requirements Specification (SRS)  
**Version:** 2.0 - Consolidated Working Baseline  
**Date:** 05 November 2026  
**Status:** Working requirements baseline; unresolved decisions require owner approval before relevant feature implementation.  
**System:** Single-location salon operations (initial release).

> **Purpose and authority.** This document defines **what** Hair Avenue must do. The separate Technical Architecture and Design document defines **how** it will be implemented. This consolidated version incorporates the later confirmed decision to use **product/SKU-level barcodes and quantity-based retail stock**, **not unique per-physical-unit inventory records**. It is not evidence that unresolved business policies have been approved.

## 1. Purpose, objectives and scope

### 1.1 Business objectives

Hair Avenue requires one operational platform covering Gents, Ladies, Weddings and Retail. The system must centralize service catalogues, customer history, appointment handling, employee activities, a single shared POS, financial collection and reconciliation, retail stock, suppliers/purchasing, expenses and management reporting. Payroll, commission, advances and employee loans are confirmed features for a later implementation phase.

The platform must improve the accuracy and traceability of daily cashier operations while preserving historical transactions and supporting controlled growth in modules.

### 1.2 In scope

- Authentication, users, roles, permissions and operational audit history.
- A single Employee Master with designations, including Hairdresser, and optional user account association.
- Gents, Ladies, Weddings and Retail sections; service categories and independently priced section-specific services.
- Customer registration/search, purchase/service/payment history and appointments.
- One central POS for service and retail lines, invoices, receipts, transactions, discounts, authorized refunds/cancellations.
- Cash/card/bank transfer/mixed payments; section-specific bank accounts and card terminals; manager-PIN approval for bank transfers.
- One physical cash drawer with one active session and responsibility assigned to its opening cashier.
- Retail Product Master using **product code/SKU and product barcode** with quantity-level stock management; scanner support and optional product barcode labels.
- Supplier register, purchase orders, approval, partial GRNs, supplier liabilities, credits and payments.
- Expense categories, payments, financial movements and operational dashboard/reports, including management Profit & Loss.
- Confirmed future scope: employee salaries, payroll runs, commissions, advances, loans, installments and payslips.
- Optional later hardware automation when supported devices and protocols have been identified.

### 1.3 Explicit exclusions

The present approved scope does **not** include Sales Quotations, unique retail inventory identifiers/barcodes for each physical bottle/unit, a separate Hairdresser master, multiple simultaneous physical cash drawers, multi-branch or multi-tenant SaaS operations, loyalty schemes, gift vouchers, memberships, consultation/patch-test workflows, hair-color formulas, room/chair resource scheduling, or other features not agreed by the client. The system shall not silently add such modules.

### 1.4 Definitions

| Term | Meaning |
|---|---|
| Section | Business reporting classification: Gents, Ladies, Weddings or Retail. |
| Service category | Service grouping within a specific section, e.g. Gents → Hair. |
| Employee | Central staff record; Hairdresser is a designation, not a separate entity. |
| User account | Login identity with permissions; optionally linked to an employee. |
| POS | One centralized cashier checkout workflow shared across sections. |
| SKU/product barcode | Product-level stock identification; identical units use the same barcode and contribute to a quantity balance. |
| Drawer session | One opening/closing accountability period for the physical cash drawer. |
| GRN | Goods Received Note: accepted receipt of goods and corresponding stock movement. |
| Confirmed payment | Money collection recognized under the applicable payment verification rules. |
| Pending transfer | Customer-claimed bank transfer awaiting manager verification and approval. |
| Allocation | Portion of an invoice/payment or supplier payment assigned to its source and destination. |

## 2. Business organization and operating model

### 2.1 Business sections

| Section | Services/stock responsibility | Financial destination |
|---|---|---|
| Gents | Men's grooming services | Configured Gents bank account(s) and terminal(s). |
| Ladies | Women's hair and beauty services | Configured Ladies bank account(s) and terminal(s). |
| Weddings | Wedding-related services | Configured Weddings bank account(s) and terminal(s). |
| Retail | Product catalogue, physical stock and retail sales | Uses the selected parent section's (Gents, Ladies or Weddings) configured bank account/terminal; remains Retail in reports. |

An employee can work across multiple sections; the section classification of a service does not automatically restrict employee eligibility. Each section may contain similar service names with different codes/prices. Retail products are not Service Master records.

### 2.2 Initial physical operation

- One location, one central POS counter and one shared physical cash drawer.
- Several authorized users may have Cashier permissions, but **only one cashier-owned drawer session may be active**.
- The cashier who opens a session owns its ordinary operations and closing. Signing out does not close the drawer. No automatic cashier switching is allowed during an open session; exceptional takeover/closure requires an authorized and audited manager override.
- Actual opening cash is entered manually for **each** session. No fixed opening float and no mandatory automatic carry-forward from previous closing.
- Cash movements affect physical drawer balance; card and bank transfers do not.

### 2.3 External systems boundary

Hair Avenue records and reconciles payment instructions/results, but banks and card networks remain authoritative for actual financial settlement. A manually entered transfer reference does not prove money has arrived. Card terminal automation requires validated provider/device support and is not assumed merely because the device has a USB/LAN connection.

## 3. Users, designations, access and responsibility

| Role | Main allowed work | Important restrictions |
|---|---|---|
| Admin | Manage system users, permissions, master data, financial mappings, approved operational settings. | Sensitive overrides must be auditable; admin access is not a reason to omit audit trails. |
| Manager | Supervise operations, verify transfers by personal PIN, approve permitted PO/adjustment/refund actions, view authorized reports. | Each approval must be attributed to the actual manager; no shared PIN. |
| Cashier | Find/create customers, create invoices, record payments, open/use/close their own drawer, print receipts. | Cannot self-approve a pending bank transfer; cannot normally close another cashier's session. |
| Stock Keeper | Products, purchasing, GRN receipts, stock count/adjustment according to permissions. | Cannot silently repost a GRN, modify finalized stock movements or bypass approval policy. |
| Hairdresser | View permitted work/customer context and service history, carry out assigned services. | Designation is not system authority; APIs must check actual account permissions. |

One person may have multiple permitted roles. Designation, role and section eligibility are different concepts. Backend checks must enforce every privileged operation independently of UI hiding.

## 4. Functional requirements

**Traceability:** Requirement IDs are stable identifiers for implementation tasks, acceptance tests and QA. **Core** means required operational scope; **Later** means agreed scope delivered in a later phase; **Conditional** means subject to vendor/device confirmation. The implementation order is not a promise of calendar dates.

### 4.1 Authentication and authorization

| ID | Requirement | Release |
|---|---|---|
| FR-AUT-001 | Each application user shall authenticate using an individual account; credentials shall be protected and never displayed in plaintext. | Core |
| FR-AUT-002 | Admin shall create, activate/deactivate and assign role/permission sets to user accounts. | Core |
| FR-AUT-003 | Every protected server action shall enforce authorization even if a caller bypasses the frontend. | Core |
| FR-AUT-004 | Significant login, logout, authentication failure, role and permission changes shall be auditable. | Core |
| FR-AUT-005 | Password change and authorized reset shall be supported without exposing stored secrets. | Core |
| FR-AUT-006 | An account may link to the corresponding Employee Master record; this link shall not create a duplicate employee. | Core |
| FR-AUT-007 | Deactivated users and revoked/expired sessions shall not retain protected API access. | Core |

### 4.2 Employees and hairdressers

| ID | Requirement | Release |
|---|---|---|
| FR-EMP-001 | Maintain Employee Master with employee code, name, contact, designation, employment/active status and relevant dates. | Core |
| FR-EMP-002 | Hairdresser shall be an employee designation or capability, never a second Employee Master. | Core |
| FR-EMP-003 | Authorized employees may work across Gents, Ladies and Weddings without being confined to a single section. | Core |
| FR-EMP-004 | Employment/status/designation changes shall retain attributable history. | Core |
| FR-EMP-005 | A service invoice line shall record the performing employee where applicable, separately from the cashier. | Core |
| FR-EMP-006 | Authorized users shall view employee service/performance activity and related service histories. | Core |
| FR-EMP-007 | Later payroll and commission features shall reuse the same employee identity and historical service references. | Later |

### 4.3 Sections, service categories and services

| ID | Requirement | Release |
|---|---|---|
| FR-SRV-001 | Maintain the four business sections: Gents, Ladies, Weddings and Retail. | Core |
| FR-SRV-002 | Service catalogue shall follow Section → Category → Service; service categories belong to their section. | Core |
| FR-SRV-003 | Identically named services in different sections may have independent codes, prices and settings. | Core |
| FR-SRV-004 | Store service code, name, description, price, optional duration and active state. | Core |
| FR-SRV-005 | POS shall show valid active services for the selected section/category. | Core |
| FR-SRV-006 | Editing a service's current name/price shall not rewrite historical invoice snapshots. | Core |
| FR-SRV-007 | Service history shall retain the service section and performing employee when applicable. | Core |

### 4.4 Customers and appointments

| ID | Requirement | Release |
|---|---|---|
| FR-CRM-001 | Customer search by normalized phone/mobile number shall be available directly within POS. | Core |
| FR-CRM-002 | When no matching customer exists, cashier shall be able to register a customer inline without exiting checkout. | Core |
| FR-CRM-003 | Customer profile/history shall show linked appointments, services, performing employees, purchases, invoices and payments as authorized. | Core |
| FR-CRM-004 | Authorized users shall search customers by name, phone and customer code. | Core |
| FR-CRM-005 | Appointment management shall support create, view, edit, reschedule and cancel. | Core |
| FR-CRM-006 | Appointments shall identify customer, section, service(s), date/time and optional assigned employee. | Core |
| FR-CRM-007 | Appointment status/history and user-attributed changes shall be retained. | Core |
| FR-CRM-008 | Appointment conflict policy/status transitions shall follow the client-approved rule set, not assumptions invented by developers. | Core (policy pending) |

### 4.5 Central POS, invoices and transaction history

| ID | Requirement | Release |
|---|---|---|
| FR-POS-001 | One central POS shall sell services from all salon sections and Retail products. | Core |
| FR-POS-002 | One invoice may contain multiple service lines and product/SKU-barcode retail lines with quantities. | Core |
| FR-POS-003 | Each invoice line shall retain its business section independently of financial destination. | Core |
| FR-POS-004 | Each finalized invoice shall retain a unique number, cashier identity, customer when supplied, timestamps, item snapshots and totals. | Core |
| FR-POS-005 | Invoice totals shall correctly apply authorized line/invoice discounts, taxes if configured and rounding rules. | Core |
| FR-POS-006 | Authorized users shall search/filter transactions and generate/print receipts. | Core |
| FR-POS-007 | Voids, refunds and cancellations shall be permission-controlled and preserve references, reasons and audit. | Core |
| FR-POS-008 | Duplicate finalization/retry shall not issue duplicate invoices, stock deductions or financial movements. | Core |
| FR-POS-009 | The system shall distinguish invoice lifecycle state from confirmed, pending and partial payment state. | Core |
| FR-POS-010 | Retail sale shall reduce available **quantity of the product** at confirmed posting; no per-physical-item identification is required. | Core |
| FR-POS-011 | A service's performing employee shall be recorded at line level when relevant, independently of the logged-in cashier. | Core |

### 4.6 Payments and mixed tender

| ID | Requirement | Release |
|---|---|---|
| FR-PAY-001 | Allow cash, card, customer bank transfer and split/mixed tender payments. | Core |
| FR-PAY-002 | Record each tender amount/method, invoice reference, operator, status, time and relevant bank/terminal/reference. | Core |
| FR-PAY-003 | Confirmed cash postings shall create corresponding drawer movements; card and bank transfers shall not change cash drawer balance. | Core |
| FR-PAY-004 | Payment allocation shall retain financial destination for section-specific card/bank collections; mixed-section invoices require unambiguous routing. | Core |
| FR-PAY-005 | A pending customer transfer shall not increase confirmed paid amount until separately approved. | Core |
| FR-PAY-006 | Payment processing shall prevent silent overpayment, duplicate settlement and ambiguous retries. | Core |
| FR-PAY-007 | Partial payment, pending amount and outstanding balance shall be available until resolved. | Core |
| FR-PAY-008 | Corrections/refunds shall reference original collection and issue traceable inverse movements where appropriate. | Core |

### 4.7 Daily physical cash drawer

| ID | Requirement | Release |
|---|---|---|
| FR-CASH-001 | At most one physical drawer session shall be open at any time. | Core |
| FR-CASH-002 | Opening cashier shall manually enter the actual opening cash amount. | Core |
| FR-CASH-003 | No fixed float or automatic previous-day closing-to-opening carry-forward shall be imposed. | Core |
| FR-CASH-004 | Each cash movement shall retain drawer session, signed amount/type, operator, timestamp, reason and source reference. | Core |
| FR-CASH-005 | Expected close cash shall equal opening amount plus all valid cash-in movements minus cash-out movements. | Core |
| FR-CASH-006 | Only the original opening cashier may perform ordinary close. | Core |
| FR-CASH-007 | Close shall record counted cash, expected cash and variance. | Core |
| FR-CASH-008 | Logging out shall not automatically close the drawer. | Core |
| FR-CASH-009 | Emergency takeover/close by Admin/Manager requires explicit permission, reason and an audit record. | Core |
| FR-CASH-010 | Card and bank receipts shall remain visible in reconciliation but shall not be treated as physical cash. | Core |

### 4.8 Section bank accounts and Retail assignment

| ID | Requirement | Release |
|---|---|---|
| FR-BNK-001 | Configurable bank accounts shall be assignable separately to Gents, Ladies and Weddings. | Core |
| FR-BNK-002 | Admin shall map Retail to one selected parent section (Gents, Ladies or Weddings) for bank/card destination routing. | Core |
| FR-BNK-003 | Retail revenue and stock reports shall remain classified as Retail regardless of routing parent. | Core |
| FR-BNK-004 | A later mapping change shall never rewrite historical bank-account/terminal references of earlier transactions. | Core |
| FR-BNK-005 | Record confirmed bank receipts, applicable deposits, withdrawals, transfers and bank-paid expenses with audit references. | Core |
| FR-BNK-006 | Moving salon-owned money between drawer and bank, or between accounts, shall not count as new sales revenue. | Core |
| FR-BNK-007 | Display recorded system ledger values separately from externally verified bank statement balances. | Core |

### 4.9 Card terminal configuration/integration

| ID | Requirement | Release |
|---|---|---|
| FR-CRD-001 | Register card terminals and assign the appropriate terminal(s) to Gents, Ladies and Weddings. | Core |
| FR-CRD-002 | Retail card collections shall use the terminal destination of Retail's configured parent section. | Core |
| FR-CRD-003 | Card payment records shall retain amount, invoice, operator, terminal, provider transaction reference and result. | Core |
| FR-CRD-004 | Manual/card result workflow shall distinguish approved, declined, cancelled and unknown/unverified outcomes. | Core |
| FR-CRD-005 | When a compatible terminal integration is approved, POS shall send the authorized amount and receive provider response. | Conditional later |
| FR-CRD-006 | Unknown/timeout outcomes shall be reconciled before retry to avoid duplicate charging. | Core for safe handling; automated retrieval conditional |

### 4.10 Customer bank-transfer verification and manager PIN

| ID | Requirement | Release |
|---|---|---|
| FR-TRF-001 | Cashier-entered bank transfer shall begin in **Pending Verification**. | Core |
| FR-TRF-002 | Record receiving account, claimed amount, customer reference, invoice allocation and cashier. | Core |
| FR-TRF-003 | Authorized manager shall verify actual bank receipt independently and approve/reject using their own private PIN distinct from login password. | Core |
| FR-TRF-004 | PIN-based verification is restricted to accounts with transfer-approval permission. | Core |
| FR-TRF-005 | Save approver user identity, outcome, time, evidence/remarks and associated payment reference. | Core |
| FR-TRF-006 | Only approved transfers contribute to confirmed invoice paid balance. Rejected attempts preserve history. | Core |
| FR-TRF-007 | Approval PINs shall be strongly hashed, never retrievable, and repeated wrong attempts shall be rate limited/audited. | Core |

### 4.11 Retail products, categories, stock and barcode

| ID | Requirement | Release |
|---|---|---|
| FR-INV-001 | Maintain Product Master containing product code/SKU, product barcode, product name, category, brand, cost/price and active state. | Core |
| FR-INV-002 | Inventory shall be tracked by **product quantity**, not unique identity for each physical unit. | Core |
| FR-INV-003 | Identical units of one product may share one product barcode; scanning resolves the product and increments/selects quantity. | Core |
| FR-INV-004 | Stock balance shall derive from approved receipts, sales, returns and adjustments with traceable stock movements. | Core |
| FR-INV-005 | Finalizing sale shall prevent negative stock under the approved stock availability rule and concurrent requests. | Core |
| FR-INV-006 | Stock movement history shall record product, signed quantity, source, unit cost where relevant, actor and timestamp. | Core |
| FR-INV-007 | Authorized stock counts, damage/write-off and adjustments shall require reasons and audit history. | Core |
| FR-INV-008 | Retail Product Categories shall be separate from salon Service Categories. | Core |
| FR-INV-009 | Barcode scanners shall support POS lookup by product barcode; optional labels may be generated/reprinted at **product level**. | Core for scanning; label printing conditional |
| FR-INV-010 | Expiry/batch attributes may be captured if the client activates them; they do not imply per-unit item identities. | Optional/configurable |

### 4.12 Suppliers, purchase orders and GRN

| ID | Requirement | Release |
|---|---|---|
| FR-PRC-001 | Maintain Supplier Master with contact, status, history and applicable credit information. | Core |
| FR-PRC-002 | Create POs with supplier, items/products, quantities, prices/costs and responsible staff. | Core |
| FR-PRC-003 | Support PO draft, approved, partially received, fully received and cancelled states. | Core |
| FR-PRC-004 | Record GRNs linked to PO and supplier, with receipt date, accepted quantities, cost and receiver. | Core |
| FR-PRC-005 | Allow multiple partial GRNs while enforcing remaining quantities and the approved over-receipt policy. | Core |
| FR-PRC-006 | Confirmed GRN posting shall **increase product stock quantity** via auditable stock movements, not create one record/barcode per unit. | Core |
| FR-PRC-007 | GRN posting shall be idempotent; retries shall not receive stock twice. | Core |
| FR-PRC-008 | PO approval/receiving rights shall follow the configured approved permission policy. | Core |

### 4.13 Supplier liability, outstanding credit and payments

| ID | Requirement | Release |
|---|---|---|
| FR-SUP-001 | Record supplier invoice/credit liability separately from order and stock receipt; no PO alone counts as cash payment. | Core |
| FR-SUP-002 | Allow full/partial supplier payments allocated to open liabilities. | Core |
| FR-SUP-003 | Show due/overdue and outstanding supplier amounts. | Core |
| FR-SUP-004 | Actual supplier payment by cash/bank shall create the corresponding financial movement exactly once. | Core |
| FR-SUP-005 | Prevent duplicate liability creation, supplier payment application and over-allocation. | Core |
| FR-SUP-006 | Supplier history shall show POs, GRNs, invoices/credit, payments and balances. | Core |

### 4.14 Expenses

| ID | Requirement | Release |
|---|---|---|
| FR-EXP-001 | Maintain operational Expense Categories and their active state. | Core |
| FR-EXP-002 | Record expense description, category, amount, date, payment method, operator and applicable section/source. | Core |
| FR-EXP-003 | A confirmed cash/bank paid expense shall create one linked cash/bank movement. | Core |
| FR-EXP-004 | Authorized staff shall search, filter and report expenses by category/date/method. | Core |
| FR-EXP-005 | Supplier liability settlement and balance transfer shall not also create a duplicate operating expense or cost. | Core |

### 4.15 Payroll, commissions, employee advances and loans

| ID | Requirement | Release |
|---|---|---|
| FR-HR-001 | Payroll shall reuse central Employee Master; no separate Hairdresser payroll identity. | Later |
| FR-HR-002 | Support salary terms, period-based payroll runs, earnings/allowances/deductions, approvals and payment history. | Later |
| FR-HR-003 | Configure service/employee-based commission rules using percentage or fixed amount with effective dates. | Later |
| FR-HR-004 | Commission earnings shall reference performing employee and source service transaction; discount/refund policy must be applied. | Later |
| FR-HR-005 | Record salary advances, disbursement and outstanding recovery/deductions. | Later |
| FR-HR-006 | Record employee loans, disbursements, installment schedules/repayments and balance. | Later |
| FR-HR-007 | Payroll shall prevent duplicate recovery of any advance or loan installment. | Later |
| FR-HR-008 | Generate permission-restricted payslips and retain immutable finalized payroll period history. | Later |
| FR-HR-009 | Refund/cancellation-related commission reversals/adjustments shall be auditable. | Later |
| FR-HR-010 | Commission eligibility for historical invoices prior to payroll activation shall be a separately approved backfill policy; do not assume retroactive earnings. | Later |

### 4.16 Dashboard, reports and Profit & Loss

| ID | Requirement | Release |
|---|---|---|
| FR-RPT-001 | Display authorized summary KPIs for sales, payments, cash drawer, stock and operations. | Core |
| FR-RPT-002 | Sales reports shall filter/break down by date, section, service/product, cashier, employee and payment method where applicable. | Core |
| FR-RPT-003 | Inventory reports shall show quantity on hand, movements, stock value, purchases and adjustments by product/category. | Core |
| FR-RPT-004 | Financial reporting shall include opening/closing drawers, cash variances, bank receipts/transfers and card terminal transactions. | Core |
| FR-RPT-005 | Purchasing reports shall show supplier PO, GRN, outstanding liabilities/credit and settlement. | Core |
| FR-RPT-006 | Expense reports shall summarize category/date/method/section where applicable. | Core |
| FR-RPT-007 | Employee performance reports shall show attributable completed services and authorized metrics. | Core |
| FR-RPT-008 | Management Profit & Loss shall distinguish net revenue, direct retail cost of goods, operating expense and available payroll costs; internal transfers and principal loan/advance movements must not become revenue/expense. | Core, extend when payroll launches |
| FR-RPT-009 | Payroll, payslip, commission, advances and loans reports shall be permission-restricted when corresponding modules launch. | Later |
| FR-RPT-010 | Reports shall disclose incomplete/unapproved collections and follow an approved revenue/cost recognition policy. | Core (policy pending) |

### 4.17 Audit, administration and data integrity

| ID | Requirement | Release |
|---|---|---|
| FR-ADM-001 | Significant financial, stock, approval, security and permission changes shall retain actor/time/source and before/after information where appropriate. | Core |
| FR-ADM-002 | Historical invoices, payment destination references and financial account/terminal choices shall not be rewritten when configuration changes. | Core |
| FR-ADM-003 | Finalized invoices, stock, drawer and payroll postings shall not be invisibly altered; corrections use auditable reversal/adjustment flows. | Core |
| FR-ADM-004 | Sensitive configuration such as section routing, bank accounts, terminal mappings and manager PIN policy shall be Admin/authorized-user controlled. | Core |
| FR-ADM-005 | Critical concurrent money and stock operations shall remain consistent and resist double posting. | Core |
| FR-ADM-006 | Every confirmed finalization/receipt/payment action shall produce a durable reference sufficient to investigate reconciliation differences. | Core |

## 5. Operational workflow requirements

### 5.1 Cashier opens and closes drawer

1. Authorized Cashier logs in and requests drawer open.
2. System confirms no other active drawer session and captures **actual manually counted opening cash**.
3. All qualifying cash inflows/outflows for that session are recorded with references; card/bank receipts are tracked separately.
4. Owner continues to operate POS. Logout alone does not transfer ownership or close the session.
5. Owner enters physically counted cash during close; system shows expected cash and variance.
6. Session is finalized with operator and timestamp; only explicitly audited authorized override may close/take over when the owner cannot do so.

### 5.2 Service/retail checkout

1. Cashier locates customer by phone or creates one inline.
2. Add Section → Category → Service lines and assign performing employee where relevant; add product-level barcode retail lines and quantities.
3. Review prices, permitted discounts, line sections, invoice total and outstanding balance.
4. Choose cash/card/transfer/mixed tender; for non-cash, use correct section financial destination and preserve allocation.
5. Transfer tender remains pending manager verification; card tender follows recorded authorized provider/manual verification workflow.
6. Finalize according to approved payment/partial-payment policy; invoice identity, payment statuses and associated quantity stock changes remain consistent.
7. Print/generate receipt and preserve audit/history.

### 5.3 Bank-transfer approval

1. Cashier enters transfer reference, target bank account, claimed amount and invoice allocation.
2. Payment is **Pending Verification**, therefore not confirmed-paid.
3. An authorized Manager verifies actual bank credit independently.
4. That specific Manager supplies their private approval PIN and approves/rejects with remarks.
5. Approvals affect confirmed paid balance once only; rejection remains visible/auditable.

### 5.4 Purchase, receive and settle supplier credit

1. Stock Keeper drafts PO with products, quantities and costs; authorized approver approves when required.
2. Receiver records accepted product quantities in a GRN, including partial receipt.
3. One confirmed GRN posting increases product quantities once and updates PO receiving balance.
4. Supplier invoice/liability is recorded separately, avoiding duplicate AP creation for the same bill.
5. Supplier payment is allocated in full/part; actual disbursement posts linked cash/bank movement.
6. Reports show outstanding liability and movement history without double counting purchase as both payment and expense.

### 5.5 Payroll and commission (later release)

1. Configure salary and commission policy for central Employee Master records.
2. Identify eligible service-line source records using historical employee attribution and applicable commission rule effective dates.
3. Create period payroll, deductions, advances, loan installments and commission adjustments.
4. Approve and pay payroll with access restrictions, payslips and stable period history.
5. Historical invoices and transactions are never mutated to implement payroll; only new payroll records/references are added.

## 6. Business data and historical rules

### 6.1 Required logical records

| Domain | Logical records (non-technical requirements) |
|---|---|
| Identity/HR | Employee, Account, Role, Permission, Role Assignment, Audit Event. |
| Services/CRM | Business Section, Service Category, Service, Customer, Appointment, Service Performance/Invoice Line. |
| Sales | Invoice, Invoice Line, Customer Payment, Tender Allocation, Refund/Void Reference. |
| Finance | Drawer Session, Cash Movement, Bank Account, Bank Ledger Movement, Card Terminal, Section Financial Assignment, Transfer Approval. |
| Retail | Product, Product Category, Product-level Barcode, Quantity Stock Movement, Adjustment/Count. **No per-unit stock entity required.** |
| Purchasing/AP | Supplier, PO and PO Line, GRN and GRN Line, Supplier Invoice/Liability, Supplier Payment and Allocation. |
| Expense | Expense Category, Expense and Expense Payment Reference. |
| Later Payroll | Salary Terms, Commission Rule/Earning, Payroll Run/Line, Advance, Employee Loan/Installment, Payslip. |

### 6.2 Mandatory history/integrity principles

- Stable unique business references for employees, customers, invoices, PO/GRN, payments and supplier liabilities.
- Preserve invoice line names, service/product codes, quantities, prices, discounts, service performer, business section and applicable tax snapshot if configured.
- Preserve historical payment routing destination and actual approving user's identity even when configuration/user status later changes.
- Preserve product-level stock movements and computed on-hand quantity; do not backfill individual retail item identities.
- Financial figures use precise decimal representation, documented rounding policy and positive/negative movement conventions.
- Critical business actions must be idempotent and transactional (or explicitly safely recoverable where an external terminal is involved).
- Privacy/visibility rules apply to customer contact details, manager PIN actions and payroll records.

## 7. Interfaces and user experience

### 7.1 Major navigation

Dashboard; Sales (POS, Transactions, Sales Report); Appointments; Customers; Services (Service Catalog, Categories); Inventory (Products, Stock Management, Product Categories); Suppliers & GRN (Suppliers, Purchase Orders/GRN, Supplier Payments, Outstanding/Credit); Expenses (Expense List, Categories); Payroll (Run Payroll, Advances, Loans, Payslips — later phase); Employees; Reports (Profit & Loss, Sales, Employee Performance, Inventory); Settings/Administration. **No Quotations menu.**

### 7.2 Device interfaces

- POS: keyboard/scanner friendly and legible at cashier desktop; tables/forms remain appropriately responsive on smaller authorized screens.
- Barcode scanner: supports product barcode lookup, not per-unit lookup; product label printer is conditional on available hardware.
- Receipt printer: receipt output/print support; paper widths, connection and templates are confirmation items.
- Card terminal: core manual verification and recording possible; automated amount transfer and response require confirmed vendor ECR/SDK/API protocol.
- Bank verification: manager checks real bank evidence outside POS unless a verified bank integration is separately approved.

### 7.3 Reporting/export

Staff with appropriate permission shall view filtered reports and supported controlled exports. Exact file formats, columns, page sizes and export delivery rules are part of later technical/UI acceptance.

## 8. Non-functional requirements

| ID | Requirement | Verification approach |
|---|---|---|
| NFR-SEC-001 | Passwords and manager PINs must be securely hashed; authenticated transport and secret management are mandatory. | Security review, negative tests. |
| NFR-SEC-002 | Backend must enforce role/permission checks on every protected operation. | Unauthorized action tests. |
| NFR-SEC-003 | No raw card PAN, CVV or bank/card PIN is persisted in application data/logs. | Schema/log inspection. |
| NFR-SEC-004 | Log failures/approvals with actor identity without leaking credentials or personally sensitive payloads unnecessarily. | Audit/log review. |
| NFR-INT-001 | Confirmed invoice, GRN, cash and payment operations must be atomic/idempotent as applicable. | Retry, crash and concurrent request tests. |
| NFR-INT-002 | Finalized financial and inventory history must be reversible via controlled adjustments rather than overwritten. | Correction/reversal tests. |
| NFR-CON-001 | Simultaneous cashier/payment/stock requests may not create two open drawers, negative stock or duplicate postings. | Concurrency tests. |
| NFR-DAT-001 | Monetary and quantity calculations must be accurate and consistently rounded under documented policy. | Boundary/rounding tests. |
| NFR-REL-001 | Production must have verified backup, restore and operational recovery procedures. Targets TBD. | Backup/restore exercise. |
| NFR-USA-001 | Core POS workflow must be practical for cashier use, including product scanning and clear pending-payment visibility. | User acceptance testing. |
| NFR-USA-002 | Administrative/staff screens should be responsive without compromising desktop POS efficiency. | Viewport/browser tests. |
| NFR-PER-001 | Lookup, scanning and checkout response goals must be set from realistic POS/device loads; no arbitrary fixed SLA is approved yet. | Agreed performance test plan. |
| NFR-OBS-001 | Operational errors must have traceable request/reference IDs and sufficiently structured diagnostics. | Failure simulation. |
| NFR-MNT-001 | Features must be implementable incrementally without rewriting unrelated modules or corrupting historical data. | Migration and regression checks. |

## 9. Core acceptance scenarios

| ID | Acceptance scenario / expected result |
|---|---|
| AT-001 | Cashier opens first drawer session with any valid manually counted amount; second concurrent open is rejected. |
| AT-002 | Different cashier cannot normally close opening cashier's session; manager override is recorded with reason. |
| AT-003 | Cash purchase raises expected drawer cash, while card/transfer does not. |
| AT-004 | Gents and Ladies each have a service named "Hair Cut" at different configured prices; invoicing preserves section and selected price. |
| AT-005 | Customer phone lookup returns existing profile or allows inline registration, without abandoning invoice. |
| AT-006 | Invoice with service and retail product lines preserves performing employee for service, cashier for invoice and separate Retail reporting. |
| AT-007 | Scanning identical product barcodes twice results in quantity 2 of one SKU, not two individual-unit identities. |
| AT-008 | Concurrent sales of insufficient product quantity cannot oversell or double deduct under the selected stock rule. |
| AT-009 | Cash + card + pending bank transfer split tender tracks confirmed-paid separately from pending. |
| AT-010 | Manager PIN approves verified transfer; wrong PIN/unapproved manager cannot approve. Full approval audit is preserved. |
| AT-011 | Retail routing to Ladies uses Ladies card/bank destinations but Retail sales report stays under Retail. Historical routing survives future remap. |
| AT-012 | Partial GRN increases quantity once and updates outstanding PO quantity, including retry safety. |
| AT-013 | Partial supplier payment reduces outstanding credit exactly once and posts matching cash/bank movement. |
| AT-014 | Expense and supplier liability settlement do not double count management P&L cost. |
| AT-015 | Canceled/refunded invoice preserves history and performs controlled stock/payment reversals. |
| AT-016 | Appointments can be created, rescheduled and cancelled, retaining customer history and user attribution. |
| AT-017 | In later payroll phase, commission links to historical service performer and payroll links to same Employee ID without altering source invoice. |
| AT-018 | Users lacking permissions cannot access protected APIs by direct HTTP requests. |
| AT-019 | Duplicate checkout/pay/GRN requests produce only one effective business posting. |

## 10. Release grouping and dependencies

| Release group | Business scope | Dependencies |
|---|---|---|
| R0 – Technical foundation | Repository setup, security infrastructure, shared architecture, database migrations, test infrastructure. | Approved stack and environment. |
| R1 – Masters & identity | Authentication/roles, Employees, Sections/Categories/Services, Customers. | R0. |
| R2 – Financial setup | Bank accounts/terminal mapping, Retail mapping, daily drawer ownership and cash movements. | R1. |
| R3 – Service POS and collections | Invoice/service lines, mixed payment, bank transfer approval, transaction history, receipts. | R1–R2. |
| R4 – Retail inventory & purchasing | Products/SKUs/barcodes, quantity movement, stock count, Suppliers, PO, partial GRN, supplier credit/payment. | R1–R3 as relevant. |
| R5 – Remaining operations | Retail checkout integration, Appointments, Expenses and workflows. | Relevant preceding modules. |
| R6 – Reporting and reconciliation | Dashboard, section reports, stock/credit/cash/bank, employee performance, management P&L. | Reliable posted source records. |
| R7 – Later payroll | Salary structures, payroll, commissions, advances, loans, payslips. | Employee and performed-service history. |
| R8 – Conditional hardware integration | Card-terminal ECR/SDK, scanner/printer tuning and device acceptance. | Confirmed hardware/vendor protocols. |

These are dependency-oriented groups, not fixed delivery dates. Smaller end-to-end vertical features within each group may be implemented separately, but foundation must not accidentally pre-implement future payroll logic.

## 11. Open decisions requiring owner approval

**Do not silently choose rules in this section during implementation.** Technical defaults may be proposed, not treated as approved business policy.

| ID | Decision / clarification | Impacts |
|---|---|---|
| TBD-001 | Exact appointment statuses, collision policy, reschedule restrictions and permissions. | Appointments. |
| TBD-002 | Purchase approval levels; whether unplanned/direct GRNs are allowed; over-receipt treatment. | Purchasing. |
| TBD-003 | Discount, refund, invoice void, price override and stock adjustment thresholds. | POS/Inventory. |
| TBD-004 | Exact cashier UI and bank/card settlement allocation when one invoice spans multiple financial sections. | Mixed-section payment. |
| TBD-005 | Retail single parent applies to **both** bank and card by default; any separate mapping requires explicit revision. | Retail routing. |
| TBD-006 | Who may be marked as performing employee; multiple performers and commission eligibility basis. | Sales/Payroll. |
| TBD-007 | Payroll periods, leave/time inputs, statutory contributions/deductions, loan/advance policies and approvals. | Later Payroll. |
| TBD-008 | Supplier invoice tax fields, matching tolerances, due dates and return/credit note policy. | AP/Purchasing. |
| TBD-009 | Actual acquiring banks, card-terminal models and supported automation protocol. | Device integration. |
| TBD-010 | Hosting topology, POS offline policy, audit retention, privacy policy, backup frequency, RPO/RTO. | Production operations. |
| TBD-011 | Tax, discount distribution, retail stock cost valuation, revenue recognition and P&L period-close policy. | Financial reporting. |
| TBD-012 | Number of users, acceptable performance budgets, screen/printer models, network reliability. | Quality acceptance. |
| TBD-013 | Wedding-specific deposits/booking policies, if beyond normal appointments and service invoices. | Weddings. |
| TBD-014 | Whether partial payment can finalize a sale/receipt and when retail stock is released for unverified tender. | POS/Inventory/Finance. |
| TBD-015 | Whether walk-in sales may proceed without a customer profile and what minimal customer data is required. | CRM/POS. |

## 12. Requirements management, sign-off and changes

- This file is the business requirements source; the technical design shall not alter business rules without explicit owner review.
- A feature is accepted only after its requirement IDs, security/validation tests and relevant acceptance scenarios are verified.
- New requirements or policy clarifications must update this SRS and the technical decision log before corresponding code is changed.
- "Implemented" means code, database migration, user interface, permissions, tests and documentation are completed as appropriate; an AI agent's summary alone is not proof.
- The API contract is maintained via the **generated OpenAPI/Swagger specification** in the backend; this SRS does not duplicate endpoint schemas.

**Client/business owner review:** Pending.  
**Technical design review:** Pending.  
**Next scheduled step:** Validate open decisions relevant to the first implementation feature, then implement incrementally.
