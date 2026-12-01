export const POS_TERMINAL_VIEWPORT = { width: 1366, height: 768 } as const;

export const POS_BILLING_SECTION_CODES = ['GENTS', 'LADIES', 'RETAIL'] as const;
export type PosBillingSectionCode = (typeof POS_BILLING_SECTION_CODES)[number];

export function isPosBillingSectionCode(code: string): code is PosBillingSectionCode {
  return (POS_BILLING_SECTION_CODES as readonly string[]).includes(code);
}

export const POS_BRAND = {
  plum: '#70204F',
  gold: '#C9A227',
  goldHover: '#E8B84A',
  border: '#E5E7EB',
  blush: '#F6EAF2',
  ink: '#281B2A',
  surface: '#FFFFFF',
  workspace: '#F3F4F6',
  muted: '#6B7280',
} as const;

/**
 * Cashier workspace @ 1366×768: ~62/38 catalog + cart above 1280px; stacked with scroll below.
 */
export const POS_WORKSPACE_GRID =
  'grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_minmax(280px,42vh)] gap-2 overflow-hidden sm:gap-3 min-[640px]:grid-rows-[minmax(0,1fr)_minmax(300px,44vh)] min-[1024px]:grid-rows-[minmax(0,1fr)_minmax(320px,46vh)] min-[1280px]:grid-rows-1 min-[1280px]:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)] min-[1366px]:grid-cols-[minmax(0,1.72fr)_minmax(360px,1fr)]';

/** Service cards — 2 cols tablet, 3 cols at cashier terminal width */
export const POS_CATALOG_GRID =
  'grid grid-cols-2 gap-2 min-[1280px]:grid-cols-3 min-[1366px]:gap-2.5';

/** Full-height cashier portal pages (POS + invoices) */
export const CASHIER_PORTAL_PAGE_CLASS = 'flex h-full min-h-0 w-full flex-col overflow-hidden';

/** Content inset for cashier sub-portal pages opened from POS (sales, vouchers, drawer, appointments) */
export const CASHIER_PORTAL_PAGE_PADDING_CLASS =
  'p-4 sm:p-5 min-[1366px]:px-6 min-[1366px]:py-5';