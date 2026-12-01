# Gents/Ladies Combined POS — Implementation Analysis (2026-11-19)

## 1. Existing workflow (before)
- Cashier picks **GENTS**, **LADIES**, or **RETAIL** on POS welcome.
- Catalog and cart scoped to that section code only.
- Invoice lines already store **per-line `sectionId`** (revenue owner).
- Payments store **`sectionId`** = receiving context for terminal/bank routing.
- **TBD-004 / D-015** blocked all multi-section invoice settlement with HTTP 422.

## 2. Approved change
- **GENTS** and **LADIES** POS: dual catalog tabs, **one cart**, one invoice.
- **`billingSectionId`** on invoice = main POS / default receiving (card terminal, bank account).
- Line `sectionId` unchanged = section revenue.
- **RETAIL** / **WEDDINGS**: unchanged isolation (no Gents/Ladies tabs).
- Internal **`inter_section_payment_clearings`** rows when confirmed payments collect on behalf of another section.

## 3. Key files
| Layer | Files |
|-------|--------|
| Policy | `payments/utils/gents-ladies-mixed-policy.util.ts` |
| Clearing | `payments/utils/inter-section-clearing.util.ts` |
| Payments | `payments.service.ts` (context, cash, card, bank, mixed-settle) |
| Invoices | `invoices.service.ts`, draft DTOs, `invoice-billing-section.util.ts` |
| POS UI | `POSPage.tsx`, `POSCatalogBrowser.tsx`, `POSSalonCatalogTabs.tsx`, `POSCart.tsx`, `PaymentModal.tsx` |
| Schema | `invoicing.prisma` (`billingSectionId`), `inter-section-clearing.prisma` |

## 4. Accounting flow
1. Issue combined invoice: line totals sum by section → revenue reports unchanged.
2. Collect LKR N on billing section terminal (`payment.sectionId` = billing section).
3. On **CONFIRMED** payment, create OPEN clearing rows: beneficiary section net share × (payment / invoice total) where beneficiary ≠ receiving.

## 5. Risks / limits
- Legacy mixed drafts without `billingSectionId` fall back to Gents line section for receiving.
- Bank transfer **manager approval** clearing rows created on confirm (not PENDING initiate); extend if needed.
- Weddings welcome card not added to POS in this pass (catalog already section-scoped if enabled later).
- Full refund reversal of clearing status = future payroll/settlement task.

## 6. Test plan
- Unit: `gents-ladies-mixed-policy.util.spec.ts`
- Update: `payments.service.spec.ts` Gents+Ladies context
- Manual: scenarios 1–4 from master prompt on dev POS