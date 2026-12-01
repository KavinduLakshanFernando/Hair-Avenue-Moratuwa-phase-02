/** Salon sections allowed on one checkout bill (same rules as API combined checkout policy). */
export const COMBINED_CHECKOUT_SECTION_CODES = ['GENTS', 'LADIES', 'RETAIL'] as const;

export function isSupportedCartSectionMix(sectionCodes: string[]): boolean {
  if (sectionCodes.length <= 1) {
    return true;
  }
  return sectionCodes.every((code) =>
    (COMBINED_CHECKOUT_SECTION_CODES as readonly string[]).includes(code),
  );
}