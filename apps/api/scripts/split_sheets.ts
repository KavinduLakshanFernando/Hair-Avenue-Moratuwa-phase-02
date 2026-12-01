import * as path from 'path';
import * as XLSX from 'xlsx';

const masterPath = path.resolve(__dirname, '../../../Hair_Avenue_Master_Services_and_Customers.xlsx');
const wb = XLSX.readFile(masterPath);

console.log('Worksheet names:', wb.SheetNames);

for (const name of wb.SheetNames) {
  const ws = wb.Sheets[name];
  const json = XLSX.utils.sheet_to_json(ws);
  console.log(`Sheet "${name}" rows:`, json.length);
  console.log(`Sheet "${name}" sample 1st row:`, json[0]);
}

// Write Separate Sheet 1: Hair_Avenue_Services.xlsx
const wbServices = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbServices, wb.Sheets['Services'], 'Services');
const servicesFile = path.resolve(__dirname, '../../../Hair_Avenue_Services.xlsx');
XLSX.writeFile(wbServices, servicesFile);
console.log('Saved Hair_Avenue_Services.xlsx');

// Write Separate Sheet 2: Hair_Avenue_Customers.xlsx
const wbCustomers = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbCustomers, wb.Sheets['Customers'], 'Customers');
const customersFile = path.resolve(__dirname, '../../../Hair_Avenue_Customers.xlsx');
XLSX.writeFile(wbCustomers, customersFile);
console.log('Saved Hair_Avenue_Customers.xlsx');
