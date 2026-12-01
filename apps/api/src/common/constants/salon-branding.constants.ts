/** Canonical salon / business identity for receipts, invoices, vouchers, and payment slips. */
export const SALON_BRANDING = {
  name: 'HAIR AVENUE',
  branch: 'Moratuwa',
  address: 'NO 521, RAWATAWATTA, MORATUWA',
  phone: '0710339000',
  email: '',
} as const;

export const PRINTABLE_SALON_HEADER = {
  salonName: SALON_BRANDING.name,
  address: SALON_BRANDING.address,
  phone: SALON_BRANDING.phone,
  email: SALON_BRANDING.email,
};

/** Embedded on payment receipt JSON (`name` field). */
export const PAYMENT_RECEIPT_SALON_INFO = {
  name: SALON_BRANDING.name,
  branch: SALON_BRANDING.branch,
  address: SALON_BRANDING.address,
  phone: SALON_BRANDING.phone,
  taxRegistration: 'TIN-987654321',
};