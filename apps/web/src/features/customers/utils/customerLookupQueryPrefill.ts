/** Split a POS/lookup search string into quick-register name vs mobile fields. */
export function prefillQuickCustomerFromLookupQuery(query: string): {
  fullName: string;
  mobileNumber: string;
} {
  const trimmed = query.trim();
  if (!trimmed) {
    return { fullName: '', mobileNumber: '' };
  }
  const looksLikePhone = /^\+?[0-9\s-]+$/.test(trimmed);
  if (looksLikePhone) {
    return { fullName: '', mobileNumber: trimmed };
  }
  return { fullName: trimmed, mobileNumber: '' };
}