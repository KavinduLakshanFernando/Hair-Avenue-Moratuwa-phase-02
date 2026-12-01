/**
 * Normalizes service image URLs for browser loading.
 * Legacy uploads used virtual-host style; path-style works with SSL for dotted bucket names.
 */
export function normalizeServiceImageUrl(url?: string | null): string | undefined {
  if (!url?.trim()) return undefined;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'dartcodes.data.sgp1.digitaloceanspaces.com') {
      return `https://sgp1.digitaloceanspaces.com/dartcodes.data${parsed.pathname}`;
    }
    return trimmed;
  } catch {
    return undefined;
  }
}