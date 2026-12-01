/**
 * Salon POS: expose "save open bill / resume draft" in the UI.
 * Checkout still creates draft records internally when issuing; this only hides user-facing draft flows.
 */
export const SHOW_INVOICE_DRAFT_UI = false;