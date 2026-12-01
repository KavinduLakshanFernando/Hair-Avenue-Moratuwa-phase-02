import { describe, expect, it } from 'vitest';
import { getImportTemplateRows } from '@/lib/importExcelTemplates';

// downloadImportTemplate writes files; customers template uses two sheets (smoke via row data only)

describe('importExcelTemplates', () => {
  it('exposes services template columns matching backend import parser', () => {
    const rows = getImportTemplateRows('services');
    expect(rows.length).toBeGreaterThan(0);
    const keys = Object.keys(rows[0]);
    expect(keys).toEqual(
      expect.arrayContaining([
        'Service Code',
        'Service Name',
        'Section',
        'Category',
        'Price (LKR)',
        'Duration (Mins)',
      ]),
    );
  });
});