import { describe, it, expect } from 'vitest';
import { normalizeServiceImageUrl } from '@/features/pos/utils/serviceImageUrl';

describe('normalizeServiceImageUrl', () => {
  it('rewrites legacy virtual-host Spaces URLs to path-style', () => {
    expect(
      normalizeServiceImageUrl(
        'https://dartcodes.data.sgp1.digitaloceanspaces.com/hair_avanue/services/foo.jpg',
      ),
    ).toBe('https://sgp1.digitaloceanspaces.com/dartcodes.data/hair_avanue/services/foo.jpg');
  });

  it('keeps modern path-style URLs', () => {
    const url = 'https://sgp1.digitaloceanspaces.com/dartcodes.data/hair_avanue/services/bar.jpg';
    expect(normalizeServiceImageUrl(url)).toBe(url);
  });
});