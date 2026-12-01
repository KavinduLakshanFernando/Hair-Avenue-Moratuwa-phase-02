# Progress

## 2026-11-30 — Employee sales hub: fix API 400 errors

**Status:** Done (API + web).

**Change:** Employee directory fetch uses paginated `limit=100` (API max) instead of `500` (validation 400). `GET /employees/me/performance` returns **200 with zero stats** when the login has no linked employee; hub shows an admin-link notice instead of a failed request.

**Files:** `fetchActiveEmployees.ts`, `employeePerformanceApi.ts`, `CashierEmployeeSalesHubPage.tsx`, `EmployeePerformanceBrowsePage.tsx`, `employee-performance.service.ts`, `employee-performance.dto.ts`, `employee-performance.service.spec.ts`

**Validation:** `employee-performance.service.spec.ts` — 1 passed

## 2026-11-30 — Cashier portal: My daily sales (own performance)

**Status:** Done (API + web).

**Change:** Cashier **Employee performance** hub (`/my-sales`): tabs **Daily statistics** | **Employees** (card grid like reference) | **My sales**. Card → `/my-sales/employee/:id` detail with date filter, **Today’s sales**, **Month total**, payment/customer mix. Plum/blush Hair Avenue styling + **← Landing** / **← Employees** back pills.

**Files:** `employee-performance.service.ts`, `employees.controller.ts`, `employee-performance.service.spec.ts`, `CashierMyPerformancePage.tsx`, `employeePerformanceApi.ts`, `router.tsx`, `POSSectionSelection.tsx`, `AppLayout.tsx`, `cashierTerminalLayout.ts`

**Validation:** `pnpm --filter api test -- employee-performance.service.spec.ts`

**Note:** User account must be linked to an employee record; sales follow invoice line performer attribution.

## 2026-11-30 — POS 3-way split auto-fills bank remainder

**Status:** Done (web).

**Change:** Mixed payment with Cash + Card + Bank: editing cash or card now **auto-fills the bank transfer amount** with the remaining balance (not only a “Remaining LKR” hint).

**Files:** `posSplitTender.ts`, `POSCheckoutPaymentDialog.tsx`, `posSplitTender.test.ts`

**Validation:** `pnpm --filter web vitest run test/posSplitTender.test.ts`

## 2026-11-30 — POS cart live total on price/discount edit

**Status:** Done (web).

**Change:** Line totals and cart **Total** refresh while typing unit price or line discount (draft values), not only on blur. Cart-level discount already updated on change.

**Files:** `POSCart.tsx`, `pos.test.tsx`

**Validation:** `pnpm --filter web vitest run test/pos.test.tsx -t "unit price|line discount"`

## 2026-11-30 — Cashier portal Landing back pill

**Status:** Done (web).

**Change:** Shared `CashierPortalBackButton` (← **Landing**, blush pill) top-left on cashier routes: Sales, vouchers, appointments, expenses, cash drawer, POS catalog workspace.

**Files:** `CashierPortalBackButton.tsx`, `POSCatalogBrowser.tsx`, `InvoicesPage.tsx`, `VouchersPage.tsx`, `AppointmentsPage.tsx`, `ExpensesPage.tsx`, `CashDrawerPage.tsx`

## 2026-11-30 — POS cart stylist picker visual refresh

**Status:** Done (web).

**Change:** `PosEmployeeSelect` matches cart inputs (white trigger, soft borders, brand accent on open/selection) instead of dark purple panel on light cards. Dropdown list is light-themed with checkmark on selected row. Cart lines show a **Stylist** field label; bulk assign uses attention styling only until a stylist is chosen.

**Files:** `PosEmployeeSelect.tsx`, `POSCart.tsx`

## 2026-11-30 — POS section entry requires customer mobile

**Status:** Done (web).

**Change:** Choosing Gents, Ladies, or Retail opens the billing-customer dialog first (mobile/name search required; back returns to section hub). Catalog/cart remain visible behind the modal. **Register Inline** from search pre-fills the phone field with the typed number.

**Validation:** `pnpm --filter web vitest run test/pos.test.tsx -t "Mandatory POS billing customer"` — 3 passed; `customerLookupQueryPrefill.test.ts` — 2 passed.

## 2026-11-30 — Customer Excel import (two-column, no headers)

**Status:** Done (API + web).

**Change:** `POST /api/v1/imports/customers` parses headerless **name | phone** worksheets (column A/B). Headered templates still supported. Template download has “Simple (no headers)” + “With column headers” sheets. Phone normalization accepts Excel-truncated **8- and 9-digit** mobiles (e.g. `71324437` → `0771324437`). Import dialog shows a warning (not green success) when **0** rows imported.

**Validation:** `import-phone-normalizer.spec.ts` + `customer-import-rows.util.spec.ts` — 7 passed.

**Use:** Customers page → **Import Customers** → upload `.xlsx` or download template.

## 2026-11-30 — Completed sale employee correction (issued invoice lines)

**Status:** Done (API + web).

**Scope:** `PATCH /api/v1/invoices/:id/lines/:lineId/employee` with permission `invoices.correct_completed_employee` (ADMIN default). Updates only `InvoiceLine.performerId` + `InvoiceHistory` audit; no payment/cash/stock changes. Sales History invoice details: per-line **Change employee** modal with reason and concurrency `expectedPerformerId`.

**Commission:** No commission ledger in repo; performance reports read `performerId` on issued lines (dynamic).

**Files:** `invoices.service.ts`, `invoices.controller.ts`, `correct-completed-line-employee.dto.ts`, migration `20261130140000_completed_sale_employee_correction`, `ChangeInvoiceLineEmployeeDialog.tsx`, `InvoiceDetailDialog.tsx`, `InvoiceHistoryDialog.tsx`, seed permission, docs.

**Validation:**
- `pnpm --filter api test -- invoices.service.spec.ts` — pass (incl. `correctCompletedLineEmployee` cases)
- `pnpm openapi:generate` — pass
- `pnpm --filter web vitest run test/changeInvoiceLineEmployee.test.tsx` — 1 passed
- `pnpm --filter web build` — pass

**Limitations:** Managers need explicit role grant unless granted manually; inactive stylists excluded from UI picker (backend allows any employee with `canPerformServices`); printed receipts unchanged until re-print.

**2026-11-30 update:** `invoices.correct_completed_employee` also granted to **CASHIER** (migration `20261130153000_cashier_completed_employee_correct` + seed).

## 2026-11-30 — Fix 403 on refresh at `/pos/` (nginx SPA)

**Status:** Done (web deploy).

**Cause:** Vite copied `public/pos/` (banner images) to `dist/pos/`. On hard refresh, nginx `try_files` resolved `/pos/` to that physical directory (no `index.html`) → **403 Forbidden**.

**Fix:** Moved assets to `public/pos-banners/`; updated `POSSectionSelection` image URLs. Docker nginx SPA fallback now `try_files $uri /index.html` (omit `$uri/` so route paths never map to stray directories).

**Files:** `public/pos-banners/*`, `POSSectionSelection.tsx`, `infrastructure/docker/Dockerfile.web`

**Validation:** `pnpm --filter web build` — `dist/pos` absent; `dist/pos-banners/` present.

**Deploy:** Rebuild and redeploy the **web** container on CapRover.

## 2026-11-30 — Excel import download templates

**Status:** Done (web).

**Change:** **Download template** on `ExcelImportDialog` (Services catalog and other import targets). Generates `.xlsx` with column headers and sample rows aligned to backend import parsers; services file saves as `SERVICES.xlsx`.

**Files:** `importExcelTemplates.ts`, `ExcelImportDialog.tsx`, `test/importExcelTemplates.test.ts`

**Validation:** `vitest run test/importExcelTemplates.test.ts` (1 passed).

## 2026-11-30 — Production server log issues (403 RBAC, 401 auth, AUTO_SEED, health 404)

**Status:** Fixed in repo (await API + web deploy).

**Causes:**
1. **403 `product_categories.read`:** CASHIER seed mapping omitted this permission; POS `POSCatalogBrowser` calls `GET /product-categories`.
2. **401 token noise:** TanStack Query retried 401s; session init cleared credentials on 403; cross-origin refresh cookies may need `REFRESH_COOKIE_SAME_SITE=none`.
3. **AUTO_SEED warning:** Production image had no compiled `dist/prisma/seed.js`.
4. **404 on `/`:** Health probes hitting API root instead of `/api/v1/health`.

**Changes:**
- Migration `20261130120000_cashier_product_categories_read`; CASHIER seed + `RequireAnyPermissions` on category GET (also `pos:operate`, `products.read`).
- `REFRESH_COOKIE_SAME_SITE` + shared cookie builder; AuthContext no logout on 403; query client skips 401/403 retries; axios session expiry after failed refresh.
- Docker compiles seed; `PrismaService` clearer production AUTO_SEED messaging; `infrastructure/deploy/HEALTH_CHECKS.md`.

**Files:** `seed.ts`, `product-categories.controller.ts`, `prisma.service.ts`, `Dockerfile.api`, `auth.controller.ts`, `refresh-token-cookie.options.ts`, `config.schema.ts`, `AuthContext.tsx`, `axios.ts`, `queryClient.ts`, `.env.example`, migration SQL, `HEALTH_CHECKS.md`

**Validation:** `pnpm --filter api exec tsc --noEmit`; jest `token.service.spec.ts` + `product-categories.service.spec.ts` (11 passed); `vitest run src/lib/axiosAuth.test.ts` (4 passed); `pnpm --filter api build`; `pnpm --filter web build`.

**Deploy:** Run `prisma migrate deploy`; set CapRover API health to `/api/v1/health`; if API and web are on different sites set `REFRESH_COOKIE_SAME_SITE=none` on API.

## 2026-11-30 — Remove cashier portal tab bar (POS / Sales / Cash Drawer)

**Status:** Done (web).

**Change:** Removed `CashierPortalNav` strip from `POSTerminalHeader` on all cashier terminal screens (POS, Sales, workspace header). Cashiers use POS landing quick actions and direct routes instead.

**Files:** `POSTerminalHeader.tsx`, `InvoicesPage.tsx`

## 2026-11-30 — POS mandatory customer selection & quick register

**Status:** Done (web + API).

**Change:** Removed walk-in billing from POS. First cart line opens compact customer search modal (name/phone lookup + quick add Name+Phone). Pay Now and invoice **issue** require a registered customer; drafts may omit customer until checkout. Backend `issueInvoice` validates `customerId` and active customer. Historical walk-in invoices unchanged.

**Files:** `POSCustomerSelectDialog.tsx`, `POSCart.tsx`, `POSPage.tsx`, `POSCheckoutPaymentDialog.tsx`, `CustomerSearch.tsx`, `invoices.service.ts`, `pos.test.tsx`, `invoices.service.spec.ts`

**Validation:** `vitest run test/pos.test.tsx`; `jest invoices.service.spec.ts` (issue customer gate).

## 2026-11-30 — Voucher & POS checkout UX tweaks

**Status:** Done (web + API).

**Change:** Voucher sell/free dialogs: LKR **1000 / 2000 / 5000** quick-select; **No expiry date** (`validityDays: 0`). POS catalog cards add line on whole-card click. POS checkout: removed card/bank **reference** fields (auto refs on settle unchanged).

**Files:** `SellPaidVoucherDialog.tsx`, `IssueFreeVoucherDialog.tsx`, `POSCatalogBrowser.tsx`, `POSCheckoutPaymentDialog.tsx`, `voucher-code.util.ts`, `vouchers.service.ts`, `voucher.dto.ts`

**Validation:** `vouchers.service.spec.ts` (expiry sentinel test added).

## 2026-11-30 — System-wide audit logging

**Status:** Done (API policy + interceptor).

**Change:** Global `HttpMutationAuditInterceptor` logs authenticated POST/PUT/PATCH/DELETE to `security_audit_events`; expenses module domain audit added; policy doc `docs/modules/audit-logging.md`.

**Validation:** `jest http-mutation-audit.interceptor.spec.ts` (2 passed).

## 2026-11-30 — Cash Drawer: card amounts by terminal (cashier view)

**Status:** Done (web + API).

**Change:** Daily Sales Summary shows **Card collections by terminal** at the top (session card total + per-machine net/count). API includes all **active terminals** even at LKR 0. Visible with `cash_drawer.read` only.

**Files:** `SessionDailySummary.tsx`, `cash-drawer-session-summary.util.ts`

## 2026-11-30 — Card terminal recording, session summary & reconciliation (Cash Drawer)

**Status:** Done (API + Cash Drawer UI); migration apply + Orval regen pending on dev machine.

**Change:**
- Card **CONFIRM** / mixed tender sets `bankAccountId` from terminal `settlementBankAccountId` (payment modal unchanged).
- Session summary: card/bank aggregated by **session time window** (not cash `cashDrawerSessionId`); Ladies/Gents/Weddings revenue + **invoice counts**; **card collections by terminal/account**.
- `CardTerminalReconciliation` model + submit/list/review APIs; Cash Drawer **Daily Sales Summary** + **Card terminal reconciliation** panels on active session dashboard; manager review actions.
- Provider-neutral manual terminal stub only — **no ECR / hardware integration**.

**Files (principal):** `payments.service.ts`, `cash-drawer-session-summary.util.ts`, `cash-drawer.service.ts`, `cash-drawer.controller.ts`, `payments.prisma` + migration, `SessionDailySummary.tsx`, `CardTerminalReconciliationPanel.tsx`, `CashDrawerDashboard.tsx`, `docs/modules/card-terminal-reconciliation.md`

**Validation:** `jest card-terminal-reconciliation.logic.spec.ts` + `payments.service.spec.ts` (34 passed). `vitest test/cash-drawer.test.tsx` (12 passed, 4 pre-existing failures). `prisma generate` failed locally (EPERM on query engine — stop `pnpm dev:api` and re-run).

## 2026-11-30 — POS: remove portal nav strip

**Status:** Done (web).

**Change:** Removed POS/Sales/Cash Drawer tab bar from `POSPage` header; cashiers use section-home quick actions and landing **View Previous History** instead. Strip remains on Sales (`InvoicesPage`).

**Files:** `POSPage.tsx`

## 2026-11-30 — Cashier portal header nav strip (reference)

**Status:** Done (web).

**Change:** `CashierPortalNav` matches reference header: lavender/white rounded bar; active tab plum pill with white uppercase label; inactive tabs flat slate icons/text (no segment background).

**Files:** `POSTerminalHeader.tsx`

## 2026-11-30 — POS cart: dark employee picker (light + dark theme)

**Status:** Done (web).

**Change:** Replaced native stylist `<select>` (low-contrast OS menu in light mode) with `PosEmployeeSelect` — dark trigger panel, white option text, blue highlight on hover/selection, 44px rows; used per line and for bulk assign.

**Files:** `PosEmployeeSelect.tsx`, `POSCart.tsx`

**Validation:** `vitest run test/pos.test.tsx` (10 passed).

## 2026-11-30 — POS cart: inline price & line discount fields

**Status:** Done (web).

**Change:** Replaced pencil/tag edit buttons on cart lines with always-visible **Unit price** and **Line discount** inputs (LKR / % toggle); values commit on blur or Enter. Reset-to-catalog link kept when price is overridden.

**Files:** `POSCart.tsx`, `test/pos.test.tsx`

**Validation:** `vitest run test/pos.test.tsx` (10 passed).

## 2026-11-30 — Cashier Portal touch-friendly UI polish

**Status:** Done (web).

**Change:** Enlarged Open Cash Drawer modal (wider on desktop, bottom sheet on small screens) with touch-sized denomination inputs, prominent LKR 50,000 expected float, counted-total summary, and larger confirm/cancel actions. Cashier portal POS/Sales/Cash Drawer nav uses ~44px tap targets with responsive header wrapping on landing and workspace. POS billing grid gives cart more vertical space on tablet/mobile; cart Pay Now, quantity steppers, and discount field sized for cashier use; section-home quick actions wrap instead of horizontal overflow.

**Files:** `OpenDrawerDialog.tsx`, `CashDenominationCounter.tsx`, `POSTerminalHeader.tsx`, `POSTerminalShell.tsx`, `POSPage.tsx`, `InvoicesPage.tsx`, `POSCart.tsx`, `POSSectionSelection.tsx`, `posTerminal.ts`

**Validation:** `vitest run test/cash-drawer.test.tsx test/cashierTerminalLayout.test.ts` — Open Drawer dialog tests passed; 3 unrelated Cash Drawer dashboard date/KPI tests still failing pre-existing). `pnpm exec tsc --noEmit` (see session output).

## 2026-11-27 — POS: White Logo Badge & Cart Item Amount Contrast

**Status:** Done (web).

**Change:**
- **Logo on White Badge:** Applied clean white container badge (`bg-white rounded-lg/rounded-xl border border-[#EBDDE8] dark:border-white/20 p-1 shadow-xs`) for `/hair-avanue-logo.png` in both POS Landing and Billing Workspace headers, ensuring high contrast in dark mode; styled "Hair Avenue" header title with crisp `dark:text-white`.
- **Cart Line Amount & Stepper Contrast:** Fixed item amount visibility in dark mode: styled line net total with `dark:text-white font-black`, cart line quantity stepper with `dark:bg-[#2A1B2F] dark:border-[#3D2444] dark:text-white`, and styled discount controls/dropdowns with dark mode tokens.

**Files:** `POSTerminalHeader.tsx`, `POSCart.tsx`, `POSCatalogBrowser.tsx`

**Validation:** `pnpm --filter web exec tsc --noEmit` and `vitest run test/theme.test.tsx test/cashierTerminalLayout.test.ts test/pos.test.tsx` (17 passed, exit code 0).

## 2026-11-27 — Cashier Portal Dark Theme & Theme Toggle

**Status:** Done (web).

**Change:** Implemented Dark Theme support across the Cashier Portal and main web application with high-visibility Theme Toggle controls:
- Added `ThemeProvider`, `ThemeContext`, and `useTheme()` hook in `features/theme` with persistent `localStorage` (`hair_avenue_theme`), HTML class switching (`.dark`), system preference detection, and cross-tab synchronization.
- Added `ThemeToggle` component supporting `pill` and `icon` variants with smooth transitions and Lucide `Sun` and `Moon` icons.
- Styled the Cashier POS Landing page, Billing Workspace, Catalog Browser, Cart, Terminal Header, Invoices (Sales History), Appointments, Vouchers, and global shell with luxury dark tokens (`#120A14` background, `#1B111E` card surfaces, `#3D2444` borders, and rich plum accents).
- Added unit tests for theme toggling, persistence, and component variants.

**Files:** `ThemeContext.tsx`, `ThemeToggle.tsx`, `theme/index.ts`, `providers.tsx`, `index.css`, `AppLayout.tsx`, `Header.tsx`, `POSTerminalHeader.tsx`, `POSTerminalShell.tsx`, `POSSectionSelection.tsx`, `POSCatalogBrowser.tsx`, `POSCart.tsx`, `InvoicesPage.tsx`, `AppointmentsPage.tsx`, `VouchersPage.tsx`, `theme.test.tsx`, `pos.test.tsx`

**Validation:** `vitest run test/theme.test.tsx test/cashierTerminalLayout.test.ts test/pos.test.tsx` (17 passed); `pnpm --filter web exec tsc --noEmit` passed.

## 2026-11-27 — POS: logo home + post-checkout section hub

**Status:** Done (web).

**Change:** In billing workspace, **Hair Avenue** logo/title returns to POS section home (Ladies/Gents/Retail hub). After successful Pay Now issue, cashier is sent to the same hub (cart cleared).

**Files:** `POSTerminalHeader.tsx`, `POSPage.tsx`

## 2026-11-27 — POS per-service line discounts

**Status:** Done (web).

**Change:** Salon service cart lines support individual LKR or % discounts (tag control beside unit price). Totals and Pay Now use net line amounts; invoice `discountAmount` = sum of line discounts plus any cart-wide discount. No API/schema change (header discount only).

**Files:** `POSCart.tsx`, `POSPage.tsx`, `posCartTotals.ts`, `posCartTotals.test.ts`, `pos.test.tsx`, `docs/modules/pos-invoicing.md`

**Validation:** `vitest run test/posCartTotals.test.ts` (2 passed); `vitest run test/pos.test.tsx` (8 passed, 3 failed — mixed-section banner, Invoices page title, draft UI flag; unrelated to line discounts).

## 2026-11-26 — Sales history payment type filter

**Status:** Done (API + web).

**Change:** `GET /invoices?settlementTender=` filters by pay type (Cash, Card, Bank Transfer, Mix, Voucher). Sales (`InvoicesPage`) dropdown wired to API; matches PAY TYPE column.

**Files:** `invoice-filter.dto.ts`, `invoices.service.ts`, `InvoicesPage.tsx`, `invoiceTenderDisplay.ts`

## 2026-11-26 — Retail card: any active terminal + parent routing fix

**Status:** Fixed (API).

**Symptom:** Retail POS card pay failed when terminal was not on Retail section row.

**Change:** Retail billing accepts **any active** card terminal (Gents/Ladies/Weddings machines). Settlement context lists all active terminals for retail invoices. Service sections still use section-assigned terminals only.

**Files:** `payments.service.ts`, `payments.service.spec.ts`

**Validation:** `jest payments.service.spec.ts -t initiateCardPayment` (3 passed).

## 2026-11-26 — Cashier portal expenses page (history + record)

**Status:** Done (API + web).

**Change:** POS **Expenses** opens `/expenses` instead of modal only. Cashiers get terminal layout, back-to-POS, expense ledger history, and **Record Expense**. Route/API allow `pos:operate` and related perms (not only `expenses.read`).

**Files:** `POSSectionSelection.tsx`, `ExpensesPage.tsx`, `router.tsx`, `AuthGuard.tsx`, `useAnyPermission.ts`, `cashierTerminalLayout.ts`, `AppLayout.tsx`, `expenses.controller.ts`

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.

## 2026-11-26 — Appointments book: no full reload; calendar auto-refresh

**Status:** Fixed (web).

**Symptom:** **Confirm & Book Appointment** caused a full browser refresh; calendar did not show the new booking until manual reload.

**Change:** Form submit uses explicit `preventDefault`; primary action is `type="button"` + RHF `handleSubmit`. After save, `AppointmentsPage` bumps `calendarRefreshNonce` so `AppointmentCalendarView` refetches.

**Files:** `AppointmentFormDialog.tsx`, `AppointmentsPage.tsx`, `AppointmentCalendarView.tsx`

## 2026-11-26 — Cashier portal record expense permission

**Status:** Fixed in repo (API + migration).

**Symptom:** Record Salon Expense in cashier POS → `expenses.create` missing.

**Cause:** `POST /expenses` required `expenses.create` only; category list already allowed `pos:operate`. Some cashier JWTs/roles lacked expense perms until seed re-run.

**Change:** `POST /expenses` uses `RequireAnyPermissions` (`expenses.create`, `pos:operate`, `pos.access`, `cash_drawer.record_cash_out`). Migration grants expense permissions to CASHIER, MANAGER, ADMIN.

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.

## 2026-11-26 — POS bank/mixed checkout completes payment; Sales pay type column

**Status:** Done (API + web).

**Problem:** POS **Bank Transfer** and mixed bank portions created `PENDING` payments → Sales showed **OUTSTANDING** after checkout.

**Change:** Optional `counterConfirmAtPos` on bank initiate and mixed-settle bank portion creates **CONFIRMED** payments at POS (`pos.operate`). POS checkout passes `counterConfirmAtPos: true` for bank-only and mixed bank. Invoice list/detail expose `settlementTenderLabel` (Cash / Card / Bank Transfer / Mix) and `paymentTenderLines` for Mix breakdown.

**Files:** `payments.service.ts`, `payments.controller.ts`, DTOs, `invoices.service.ts`, `invoice-response.dto.ts`, `POSPage.tsx`, `InvoicesPage.tsx`, `InvoiceDetailDialog.tsx`, `invoiceTenderDisplay.ts`

**Validation:** `jest payments.service.spec.ts -t initiateBankTransfer` (6 passed); `pnpm --filter api exec tsc --noEmit` passed.

## 2026-11-26 — POS cart line price override UI

**Status:** Done (web).

**Change:** Cart lines expose pencil **Change unit price** control; overrides are sent on Pay Now via existing `unitPrice` on draft/issue DTOs. **Reset** restores catalog price when adjusted. Catalog snapshot stored as `catalogUnitPrice` on add.

**Files:** `POSCart.tsx`, `POSPage.tsx`, `apps/web/test/pos.test.tsx`

**Validation:** `vitest run test/pos.test.tsx -t "editing a cart line unit price"` passed.

## 2026-11-26 — Cash drawer print / PDF and reconciliation formula column

**Status:** Fixed in repo (await web deploy).

**Change:** Removed **Formula** column from reconciliation statement table. **Print Shift Summary** uses `printable-area` print CSS (fixes blank preview). **Download PDF** generates and saves `cash-drawer-shift-*.pdf` / `cash-drawer-reconciliation-*.pdf` via `jspdf` + `html2canvas` (`downloadPrintablePdf.ts`).

**Files:** `SessionReconciliationDialog.tsx`, `CloseDrawerDialog.tsx`, `index.css`

## 2026-11-26 — Product edit: variantName rejected

**Status:** Fixed in repo (await API deploy).

**Cause:** `PATCH /products/:id` body included `variantName` (and `brandId`) from **Edit Product Master**, but `UpdateProductDto` did not declare those fields → ValidationPipe `forbidNonWhitelisted` returned *property variantName should not exist*.

**Change:** Added `variantName` and `brandId` to `UpdateProductDto`; `ProductsService.update` persists both with brand validation.

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.

## 2026-11-26 — Cash drawer close with shortage/overage + variance explanation

**Status:** Fixed in repo (await API + web deploy).

**Symptoms:** With a **SHORTAGE** or **OVERAGE**, cashiers filled **Variance explanation** but **Confirm & Close Drawer** stayed disabled or submit failed silently.

**Root causes:**
- UI disabled confirm when the session was opened by another user (`requiresOverride && !canManagerOverride`) even though the shared drawer allows any user with `cash_drawer.close` to reconcile.
- Wrong user id comparison (`openedBy.id === user.id`) could treat the opener as a “takeover” and disable confirm.
- Close payload sent a denomination breakdown that did not include loose “Other” cash → API rejected close before variance was evaluated.
- Removed erroneous `isManagerOverride` zod rule that blocked ordinary closes.

**Changes:**
- `CloseDrawerDialog.tsx`: shared-drawer close path, `buildClosingDenominationBreakdownPayload`, confirm enabled when user may close or manager-takeover; form error surfacing.
- `cash-drawer.schema.ts`, `cash-drawer-policy.ts`
- API `closeDrawer`: any holder of `cash_drawer.close` may close active session; variance explanation required when `|variance| > 0.009`.

**Files:** `CloseDrawerDialog.tsx`, `cash-drawer.schema.ts`, `cash-drawer-policy.ts`, `cash-drawer.service.ts`, `cash-drawer.service.spec.ts`, `apps/web/test/cash-drawer.test.tsx`

**Validation:** `pnpm --filter api exec jest cash-drawer.service.spec.ts` — 21 passed; web test `allows confirm close with shortage when variance explanation is provided` — passed (other dashboard tests in same file fail on unrelated copy drift).

## 2026-11-26 — POS retail unit barcode lookup 403

**Status:** Fixed in repo (await API deploy).

**Cause:** `GET /api/v1/retail-units/lookup` required **both** `retail_units.read` and `products.read`. Production CASHIER roles often have `pos:operate` but were never re-seeded with retail unit permissions, so `PermissionsGuard` returned **403 Forbidden**.

**Change:**
- `RequireAnyPermissions` decorator + guard support (any one permission suffices).
- Lookup endpoint accepts `pos:operate`, `retail_units.read`, or `retail_units.verify`.

**Files:** `require-permissions.decorator.ts`, `permissions.guard.ts`, `retail-units.controller.ts`

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.

**Deploy:** Redeploy API on CapRover; cashier should not need re-login if JWT already includes `pos:operate`.

## 2026-11-26 — POS card / bank transfer dropdowns empty

**Status:** Fixed in repo (await API deploy).

**Cause:** Checkout loads `/card-terminals` and `/bank-accounts`, but those `GET` routes required `card_terminals.read` / `bank_accounts.read`. **CASHIER** role only had `payments.initiate_*` and `payment_routing.read`, so the API returned **403** and the UI showed “No Active Card Terminals / Bank Accounts”.

**Change:** `RequireAnyPermissions` on list endpoints (also `pos:operate`, initiate payment perms); seed adds read perms to CASHIER.

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.

## 2026-11-26 — Expense categories + users list 403

**Status:** Fixed in repo (API + web deploy).

**Cause:** `GET /expenses/categories` required **both** `expenses.read` and `expenses.categories.manage`. Sales/Payments pages called `GET /users?limit=100` without `users.read`.

**Change:** Categories list uses `RequireAnyPermissions` (`expenses.read`, `expenses.create`, `expenses.categories.manage`, `pos:operate`). Invoices/Payments pages fetch users only when `users.read` is granted.

**Validation:** `pnpm --filter api exec tsc --noEmit` passed.