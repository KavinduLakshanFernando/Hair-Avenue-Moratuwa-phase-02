import * as path from 'path';
import * as XLSX from 'xlsx';

const xlsxPath = path.resolve(__dirname, '../../../Hair_Avenue_Services.xlsx');
const wb = XLSX.readFile(xlsxPath);
const sheet = wb.Sheets[wb.SheetNames[0]];
const rows: any[] = XLSX.utils.sheet_to_json(sheet);

console.log('Keys in row 0:', Object.keys(rows[0]));
console.log('Sample row 0:', rows[0]);
console.log('Sample row 1:', rows[1]);
