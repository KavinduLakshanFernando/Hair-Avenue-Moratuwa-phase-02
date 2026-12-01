# Banking, Card Terminals & Section Payment Routing Module

## 1. Module Overview

The **Banking, Card Terminals & Section Payment Routing** module establishes the financial master data and payment routing foundation for the Hair Avenue Salon Management System. It ensures clean separation of accounts across salon business sections (`GENTS`, `LADIES`, `WEDDINGS`), configures physical point-of-sale card payment terminals, and implements the business-critical Retail Tender Routing engine.

> **Scope Boundary Invariant:** This module provides payment configuration and tender resolution services **ONLY**. It does NOT process live financial transactions, create invoice balances, execute bank transfers, interface with card terminal ECR/SDK hardware protocols, or open cash drawer sessions (reserved for TASK-008).

---

## 2. Architecture & Data Model

The data layer is managed via Prisma schema under `apps/api/prisma/schema/banking-payment-routing.prisma` and applied via migration `20261106061239_banking_card_terminals_and_payment_routing`.

### 2.1 Entity Relationship Diagram

```mermaid
erDiagram
    Section ||--o{ SectionBankAccountAssignment : "assigned to"
    Section ||--o{ SectionCardTerminalAssignment : "stationed at"
    Section ||--o| RetailPaymentRoutingSetting : "settlement parent"
    Section ||--o{ RetailPaymentRoutingHistory : "audit history target"

    BankAccount ||--o{ SectionBankAccountAssignment : "assigned via"
    BankAccount ||--o{ CardTerminal : "settlement destination"

    CardTerminal ||--o{ SectionCardTerminalAssignment : "assigned via"

    User ||--o{ RetailPaymentRoutingHistory : "changed by"

    BankAccount {
        uuid id PK
        string accountAlias
        string bankName
        string accountNumberEncrypted
        string accountNumberMasked
        string accountHolderName
        string branch
        string currency
        boolean isActive
        string notes
        timestamp createdAt
        timestamp updatedAt
    }

    CardTerminal {
        uuid id PK
        string terminalCode UK
        string terminalName
        string provider
        string model
        string serialNumber
        string tid
        uuid settlementBankAccountId FK
        boolean isActive
        string notes
        timestamp createdAt
        timestamp updatedAt
    }

    SectionBankAccountAssignment {
        uuid id PK
        uuid sectionId FK
        uuid bankAccountId FK
        boolean isDefault
        timestamp createdAt
    }

    SectionCardTerminalAssignment {
        uuid id PK
        uuid sectionId FK
        uuid cardTerminalId FK
        boolean isDefault
        timestamp createdAt
    }

    RetailPaymentRoutingSetting {
        string id PK
        uuid parentSectionId FK
        uuid updatedById FK
        timestamp updatedAt
    }

    RetailPaymentRoutingHistory {
        uuid id PK
        uuid previousParentSectionId FK
        uuid parentSectionId FK
        uuid changedById FK
        string reason
        timestamp changedAt
    }
```

---

## 3. Core Business Invariants & Invariant Safeguards

### 3.1 Masked Account Number Invariant
- Bank account numbers are stored securely with masked presentation values (`•••• •••• 5678`).
- All REST API query endpoints (`GET /api/v1/bank-accounts`, `GET /api/v1/payment-routing/*`) expose ONLY `accountNumberMasked`.
- Plaintext account numbers are never persisted in unmasked columns, returned to cashiers, or printed in application audit logs.

### 3.2 Canonical Section Tender Isolation
- Hair Avenue has 4 canonical sections: `GENTS`, `LADIES`, `WEDDINGS`, and `RETAIL`.
- Service sections (`GENTS`, `LADIES`, `WEDDINGS`) maintain independent bank accounts and card terminals.
- Each section supports multiple assigned accounts and multiple terminals, with exactly one designated as the `default` tender destination.

### 3.3 Retail Parent Section Tender Routing Invariant
- **No Direct Retail Tenders:** The database and domain service strictly reject direct assignments of bank accounts or card terminals to `RETAIL` (`400 Bad Request`).
- **Dynamic Parent Delegation:** All retail bank transfers and card payments route tender settlement dynamically through an administrator-selected parent section (`GENTS`, `LADIES`, or `WEDDINGS`).
- **Self-Routing & Inactive Parent Prevention:** Setting `RETAIL -> RETAIL` or routing to an inactive parent is prohibited with descriptive domain errors.
- **Reporting Separation:** Invoices and inventory sales remain classified as `RETAIL` for sales, service, and inventory reports, while payment tenders deposit into the parent section's accounts.
- **Immutable Audit Trail:** Every change to the Retail parent section is logged immutably in `RetailPaymentRoutingHistory` with operator ID, previous parent, new parent, timestamp, and optional justification.

### 3.4 Safe Referential Integrity & Safe Deletion
- Deleting a Bank Account currently assigned to a salon section or linked as a terminal settlement account is blocked (`409 Conflict`).
- Deleting a Card Terminal currently assigned to a section is blocked (`409 Conflict`).

---

## 4. Reusable Payment Routing Service

The `PaymentRoutingService.resolvePaymentConfiguration(sectionId, paymentMethod)` method provides the single source of truth for POS and cashier checkout workflows:

```typescript
export interface ResolvedPaymentRouting {
  originalSection: { id: string; code: string; name: string };
  effectiveSection: { id: string; code: string; name: string };
  isRouted: boolean;
  bankAccounts: RoutingBankAccountItem[];
  cardTerminals: RoutingCardTerminalItem[];
  defaultBankAccount: RoutingBankAccountItem | null;
  defaultCardTerminal: RoutingCardTerminalItem | null;
}
```

### Routing Rules Applied:
1. If `sectionId` corresponds to `GENTS`, `LADIES`, or `WEDDINGS`:
   - `isRouted: false`
   - Returns active bank accounts and card terminals assigned to that section.
2. If `sectionId` corresponds to `RETAIL`:
   - `isRouted: true`
   - Looks up current parent section from `RetailPaymentRoutingSetting`.
   - Returns active bank accounts and card terminals assigned to the parent section.
   - Preserves original section as `RETAIL`.
3. If the section has no active accounts or terminals configured for the requested payment method, raises `UnprocessableEntityException` with operational details.

---

## 5. Security & Dynamic RBAC Catalog

The module introduces 10 granular permissions registered under the `'Banking & Payment Routing'` category:

| Permission Code | Description | Default Roles Assigned |
|---|---|---|
| `bank_accounts.read` | View bank account directory and masked details | `ADMIN`, `MANAGER` |
| `bank_accounts.create` | Register new business bank accounts | `ADMIN` |
| `bank_accounts.update` | Modify bank account details and aliases | `ADMIN` |
| `bank_accounts.manage_status` | Activate, deactivate, or delete bank accounts | `ADMIN` |
| `card_terminals.read` | View POS card terminals and settlement linkages | `ADMIN`, `MANAGER` |
| `card_terminals.create` | Register new physical POS terminals | `ADMIN` |
| `card_terminals.update` | Modify terminal metadata, model, and TID | `ADMIN` |
| `card_terminals.manage_status` | Activate, deactivate, or delete card terminals | `ADMIN` |
| `payment_routing.read` | View section tender assignments & retail routing | `ADMIN`, `MANAGER`, `CASHIER` |
| `payment_routing.update` | Assign section tenders & change retail parent | `ADMIN` |

---

## 6. Frontend Administration UI

Accessible under `/banking` in the web application (guarded by `bank_accounts.read` or `payment_routing.read`):

1. **Bank Accounts Tab (`BankAccountsTab`):** Searchable table displaying alias, bank, branch, masked account number, holder, assigned sections, active badge, and action modals (create, edit, toggle status, safe delete).
2. **Card Terminals Tab (`CardTerminalsTab`):** Table displaying terminal code, name, provider, model, TID, settlement bank account alias, assigned sections, status badge, and action modals.
3. **Section Payment Routing Tab (`SectionRoutingTab`):** Overview cards for `GENTS`, `LADIES`, `WEDDINGS` detailing assigned accounts and card terminals with default stars, plus assignment dialogs with single-click default toggles. Excludes `RETAIL` direct cards.
4. **Retail Routing Tab (`RetailRoutingTab`):** Displays policy explanation, current parent section card with "Change Parent" modal, live `resolvePaymentConfiguration` preview showing effective tenders, and the immutable routing change timeline.

---

## 7. Verification & Test Coverage Summary

- **Backend Unit Tests:** 3 suites (`bank-accounts.service.spec.ts`, `card-terminals.service.spec.ts`, `payment-routing.service.spec.ts`) — **21/21 passing** (total suite 136/136 passing).
- **Backend E2E Integration Tests:** `banking-payment-routing.e2e-spec.ts` against live PostgreSQL — **25/25 passing** (total E2E suite 100/100 passing).
- **Frontend Vitest Unit Tests:** `banking.test.tsx` — **5/5 passing** (total web suite 38/38 passing).
- **Playwright Browser E2E Tests:** `banking.smoke.spec.ts` — **1/1 passing** (total Playwright suite 7/7 passing).
- **TypeScript Static Analysis:** `pnpm --filter api typecheck` and `pnpm --filter web typecheck` — **0 errors**.
- **Production Builds:** `nest build` and `vite build` — **Built cleanly**.

