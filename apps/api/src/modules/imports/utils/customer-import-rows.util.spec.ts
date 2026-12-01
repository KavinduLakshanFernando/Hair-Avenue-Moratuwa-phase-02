import {
  isCustomerSpreadsheetHeaderRow,
  mapKeyedCustomerRow,
  parseTwoColumnCustomerMatrix,
} from './customer-import-rows.util';

describe('customer-import-rows.util', () => {
  it('parses headerless two-column rows (name | phone)', () => {
    const matrix = [
      ['madushan', '750350574'],
      ['Sheron', '7730842314'],
      ['', ''],
      ['aathif', '768066660'],
    ];
    const rows = parseTwoColumnCustomerMatrix(matrix);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ fullName: 'madushan', rawMobile: '750350574' });
    expect(rows[1].fullName).toBe('Sheron');
  });

  it('does not treat data names as header rows', () => {
    expect(isCustomerSpreadsheetHeaderRow('madushan', '750350574')).toBe(false);
    expect(isCustomerSpreadsheetHeaderRow('Customer Name', 'Mobile Number')).toBe(true);
    expect(isCustomerSpreadsheetHeaderRow('Name', 'Phone')).toBe(true);
  });

  it('maps headered template columns', () => {
    const row = mapKeyedCustomerRow({
      'Customer Name': 'Jane Silva',
      'Mobile Number': '0771234567',
      Gender: 'FEMALE',
      City: 'Colombo',
    });
    expect(row?.fullName).toBe('Jane Silva');
    expect(row?.rawMobile).toBe('0771234567');
    expect(row?.gender).toBe('FEMALE');
  });
});