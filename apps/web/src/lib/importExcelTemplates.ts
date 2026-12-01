import * as XLSX from 'xlsx';
import type { ImportType } from '@/components/ExcelImportDialog';

type TemplateRow = Record<string, string | number>;

const TEMPLATE_ROWS: Record<ImportType, TemplateRow[]> = {
  services: [
    {
      'Service Code': 'SRV-001',
      'Service Name': 'Gents Hair Cut',
      Section: 'GENTS',
      Category: 'Gents Haircuts & Washing',
      'Price (LKR)': 1000,
      'Duration (Mins)': 30,
      Status: 'ACTIVE',
    },
    {
      'Service Code': 'SRV-002',
      'Service Name': 'Ladies Hair Cut',
      Section: 'LADIES',
      Category: 'Ladies Styling',
      'Price (LKR)': 1500,
      'Duration (Mins)': 45,
      Status: 'ACTIVE',
    },
  ],
  staff: [
    {
      'Member No.': 101,
      Name: 'Kamal Perera',
      'Name in Initials': 'K. Perera',
      NIC: '912345678V',
      'Joined Date': '01/01/2024',
      'Exit date': '',
    },
  ],
  retail: [
    {
      RETAIL: 'Keratin Shampoo 250ml',
      DESCRIPTION: 'Aftercare shampoo',
      'BUYING PRICE': 850,
      'SELLING PRICE': 1200,
      BALANCE: 12,
    },
  ],
  'salon-stock': [
    {
      'Brand Name': 'Wella',
      Color: '7/0 Medium Blonde',
      'Color Code': '7.0',
      Description: 'Color tube',
      'Balance as of 31.03.2026': 5,
    },
  ],
  'pos-bills': [
    {
      'Invoice No.': 'INV-0001',
      'Invoice Date': '15/08/2025',
      'Customer Name': 'Jane Silva',
      'Contact No.': '0771234567',
      'Product Name': 'Gents Hair Cut',
      Category: 'Gents Services',
      Barcode: '',
      'Sales Price': 1000,
    },
  ],
  customers: [
    {
      'Customer Name': 'Jane Silva',
      'Mobile Number': '0771234567',
      Gender: 'FEMALE',
      City: 'Colombo',
      Notes: 'Prefers morning appointments',
    },
  ],
};

const TEMPLATE_SHEET_NAMES: Record<ImportType, string> = {
  customers: 'Customers',
  staff: 'Staff',
  retail: 'Retail Stock',
  'salon-stock': 'Salon Stock',
  services: 'Services',
  'pos-bills': 'POS Bills',
};

const TEMPLATE_FILE_NAMES: Record<ImportType, string> = {
  customers: 'Hair_Avenue_Customers_Template.xlsx',
  staff: 'STAFF_DETAILS_Template.xlsx',
  retail: 'RETAIL_STOCK_LIST_Template.xlsx',
  'salon-stock': 'COLOR_STOCK_LIST_Template.xlsx',
  services: 'SERVICES.xlsx',
  'pos-bills': 'POS_BILLS_Template.xlsx',
};

export function getImportTemplateRows(importType: ImportType): TemplateRow[] {
  return TEMPLATE_ROWS[importType];
}

export function downloadImportTemplate(importType: ImportType): void {
  const workbook = XLSX.utils.book_new();

  if (importType === 'customers') {
    const simple = [
      ['madushan', '750350574'],
      ['Sheron', '7730842314'],
      ['aathif', '768066660'],
    ];
    const simpleSheet = XLSX.utils.aoa_to_sheet(simple);
    XLSX.utils.book_append_sheet(workbook, simpleSheet, 'Simple (no headers)');

    const headered = TEMPLATE_ROWS.customers;
    const headeredSheet = XLSX.utils.json_to_sheet(headered);
    XLSX.utils.book_append_sheet(workbook, headeredSheet, 'With column headers');
  } else {
    const rows = TEMPLATE_ROWS[importType];
    const worksheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, TEMPLATE_SHEET_NAMES[importType]);
  }

  XLSX.writeFile(workbook, TEMPLATE_FILE_NAMES[importType]);
}