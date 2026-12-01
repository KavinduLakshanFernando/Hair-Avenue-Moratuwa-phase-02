import * as path from 'path';
import * as XLSX from 'xlsx';

const xlsxPath = path.resolve(__dirname, '../../../Hair_Avenue_Customers.xlsx');
const wb = XLSX.readFile(xlsxPath);
const sheet = wb.Sheets[wb.SheetNames[0]];

const csvData = XLSX.utils.sheet_to_csv(sheet);
const csvPath = path.resolve(__dirname, '../../../Hair_Avenue_Customers.csv');
require('fs').writeFileSync(csvPath, csvData, 'utf-8');

console.log('Saved Hair_Avenue_Customers.csv successfully!');
