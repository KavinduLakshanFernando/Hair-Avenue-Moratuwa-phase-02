import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

// The raw CSV text from the prompt
const csvPath = path.resolve(__dirname, 'pos_bills_raw.csv');

function parseCSVLine(text: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizePhone(raw: string): string {
  let str = raw.replace(/[^0-9]/g, '');
  if (str.length === 9) str = '0' + str;
  if (str.startsWith('94') && str.length === 11) str = '0' + str.slice(2);
  if (str.length > 10 && str.startsWith('0')) str = str.slice(0, 10);
  return str;
}

const fileContent = fs.readFileSync(csvPath, 'utf8');
const lines = fileContent.split('\n').filter((l) => l.trim().length > 0);

const headers = parseCSVLine(lines[0]);
console.log('Headers:', headers);

interface RawRow {
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  contactNo: string;
  productName: string;
  category: string;
  barcode: string;
  salesPrice: number;
}

const rows: RawRow[] = [];
for (let i = 1; i < lines.length; i++) {
  const cols = parseCSVLine(lines[i]);
  if (cols.length < 12) continue;
  rows.push({
    invoiceNo: cols[0],
    invoiceDate: cols[1],
    customerName: cols[3],
    contactNo: cols[4],
    productName: cols[6],
    category: cols[7],
    barcode: cols[8],
    salesPrice: parseFloat(cols[11]) || 0,
  });
}

console.log(`Parsed ${rows.length} rows.`);

// 1. EXTRACT CUSTOMERS (Deduplicated by Phone)
const customerMap = new Map<string, {
  fullName: string;
  mobileNumber: string;
  notes: string;
  totalBills: number;
  lastVisitDate: string;
}>();

for (const r of rows) {
  const phone = normalizePhone(r.contactNo);
  const name = r.customerName.trim();
  if (!phone || phone === '710339000' || name.toLowerCase() === 'hair avenue') {
    // Salon official counter default
    continue;
  }

  if (!customerMap.has(phone)) {
    customerMap.set(phone, {
      fullName: name,
      mobileNumber: phone,
      notes: `Imported from POS billing history`,
      totalBills: 1,
      lastVisitDate: r.invoiceDate.split(' ')[0],
    });
  } else {
    const existing = customerMap.get(phone)!;
    existing.totalBills++;
    if (r.invoiceDate.split(' ')[0] > existing.lastVisitDate) {
      existing.lastVisitDate = r.invoiceDate.split(' ')[0];
    }
    // Update name if existing was lowercase or short and new is more detailed
    if (existing.fullName.length < name.length && !name.toLowerCase().includes('general')) {
      existing.fullName = name;
    }
  }
}

const customerList = Array.from(customerMap.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
console.log(`Extracted ${customerList.length} unique customers.`);

// 2. EXTRACT SERVICES (Deduplicated by Name + Section)
// Separate Services from Retail Products
const serviceMap = new Map<string, {
  serviceCode: string;
  name: string;
  section: string;
  category: string;
  price: number;
  durationMinutes: number;
  description: string;
}>();

const retailMap = new Map<string, {
  barcode: string;
  name: string;
  category: string;
  salesPrice: number;
}>();

let srvSeq = 1;

for (const r of rows) {
  const itemName = r.productName.trim();
  const cat = r.category.trim();
  const barcode = r.barcode.trim();
  const price = r.salesPrice;

  if (cat.toLowerCase().includes('retail') || cat.toLowerCase().includes('products')) {
    if (!retailMap.has(itemName)) {
      retailMap.set(itemName, {
        barcode,
        name: itemName,
        category: 'Retail Aftercare Products',
        salesPrice: price,
      });
    }
    continue;
  }

  // It's a Salon Service
  let section = 'GENTS';
  let categoryName = 'Gents Hair Care & Styling';

  const lowerName = itemName.toLowerCase();
  const lowerCat = cat.toLowerCase();

  if (lowerCat.includes('ladies') || lowerName.includes('ladies')) {
    section = 'LADIES';
    if (lowerName.includes('facial') || lowerName.includes('cleanup')) {
      categoryName = 'Ladies Skin & Facial Care';
    } else if (lowerName.includes('threading')) {
      categoryName = 'Threading & Brow Shaping';
    } else if (lowerName.includes('wax')) {
      categoryName = 'Waxing & Hair Removal';
    } else if (lowerName.includes('nail') || lowerName.includes('pedicure') || lowerName.includes('manicure')) {
      categoryName = 'Nail Care, Pedicure & Manicure';
    } else if (lowerName.includes('colour') || lowerName.includes('color') || lowerName.includes('cover')) {
      categoryName = 'Ladies Hair Color & Treatments';
    } else if (lowerName.includes('keratin') || lowerName.includes('botox') || lowerName.includes('rebonding') || lowerName.includes('treatment')) {
      categoryName = 'Hair Therapy, Botox & Keratin';
    } else if (lowerName.includes('dressing') || lowerName.includes('make up') || lowerName.includes('setting')) {
      categoryName = 'Ladies Styling & Dressing';
    } else {
      categoryName = 'Ladies Hair Cut & Styling';
    }
  } else {
    // GENTS
    section = 'GENTS';
    if (lowerName.includes('beard')) {
      categoryName = 'Beard Styling & Grooming';
    } else if (lowerName.includes('facial') || lowerName.includes('cleanup')) {
      categoryName = 'Gents Skin & Facial Care';
    } else if (lowerName.includes('massage')) {
      categoryName = 'Head & Shoulder Massages';
    } else if (lowerName.includes('gray') || lowerName.includes('cover') || lowerName.includes('bigen') || lowerName.includes('bellose') || lowerName.includes('oway')) {
      categoryName = 'Gents Hair Color & Gray Camouflage';
    } else if (lowerName.includes('kids')) {
      categoryName = 'Kids Haircuts';
    } else if (lowerName.includes('setting') || lowerName.includes('braiding')) {
      categoryName = 'Gents Hair Styling & Setting';
    } else {
      categoryName = 'Gents Haircuts & Washing';
    }
  }

  // Key to deduplicate
  const serviceKey = `${section}__${itemName.toLowerCase()}`;

  if (!serviceMap.has(serviceKey)) {
    const code = barcode ? `SRV-${barcode}` : `SRV-${String(srvSeq++).padStart(3, '0')}`;
    let duration = 30;
    if (categoryName.includes('Facial') || categoryName.includes('Pedicure')) duration = 45;
    if (categoryName.includes('Color') || categoryName.includes('Therapy')) duration = 90;
    if (categoryName.includes('Threading') || itemName.includes('Wash')) duration = 15;

    serviceMap.set(serviceKey, {
      serviceCode: code,
      name: itemName,
      section,
      category: categoryName,
      price,
      durationMinutes: duration,
      description: `${categoryName} - Salon professional service`,
    });
  } else {
    const existing = serviceMap.get(serviceKey)!;
    // Keep max standard price
    if (price > existing.price) {
      existing.price = price;
    }
  }
}

const serviceList = Array.from(serviceMap.values()).sort((a, b) => {
  if (a.section !== b.section) return a.section.localeCompare(b.section);
  if (a.category !== b.category) return a.category.localeCompare(b.category);
  return a.name.localeCompare(b.name);
});
console.log(`Extracted ${serviceList.length} unique services across GENTS & LADIES.`);

// 3. BUILD EXCEL WORKBOOK WITH 2 SHEETS
const wb = XLSX.utils.book_new();

// Sheet 1: Services Catalog
const servicesSheetData = serviceList.map((s, idx) => ({
  '#': idx + 1,
  'Service Code': s.serviceCode,
  'Service Name': s.name,
  'Section': s.section,
  'Category': s.category,
  'Price (LKR)': s.price,
  'Duration (Mins)': s.durationMinutes,
  'Description': s.description,
  'Status': 'ACTIVE',
}));
const wsServices = XLSX.utils.json_to_sheet(servicesSheetData);
wsServices['!cols'] = [
  { wch: 5 },
  { wch: 15 },
  { wch: 38 },
  { wch: 12 },
  { wch: 32 },
  { wch: 14 },
  { wch: 16 },
  { wch: 40 },
  { wch: 10 },
];
XLSX.utils.book_append_sheet(wb, wsServices, 'Services Catalog');

// Sheet 2: Customers Master
const customersSheetData = customerList.map((c, idx) => ({
  '#': idx + 1,
  'Customer Name': c.fullName,
  'Mobile Number': c.mobileNumber,
  'Total Visits (Aug)': c.totalBills,
  'Last Visit': c.lastVisitDate,
  'Status': 'ACTIVE',
  'Notes': c.notes,
}));
const wsCustomers = XLSX.utils.json_to_sheet(customersSheetData);
wsCustomers['!cols'] = [
  { wch: 5 },
  { wch: 25 },
  { wch: 16 },
  { wch: 18 },
  { wch: 14 },
  { wch: 10 },
  { wch: 35 },
];
XLSX.utils.book_append_sheet(wb, wsCustomers, 'Customer Master');

const outputPath = path.resolve('Hair_Avenue_Services_and_Customers_Master.xlsx');
XLSX.writeFile(wb, outputPath);
console.log(`Generated Excel workbook at: ${outputPath}`);
