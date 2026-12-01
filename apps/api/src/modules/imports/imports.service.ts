import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import * as XLSX from 'xlsx';
import { Prisma, ProductType, InventoryMovementType } from '@prisma/client';
import {
  CustomerImportRow,
  isCustomerSpreadsheetHeaderRow,
  mapKeyedCustomerRow,
  parseTwoColumnCustomerMatrix,
} from './utils/customer-import-rows.util';
import { normalizeImportPhone } from './utils/import-phone-normalizer';

export interface ImportResult {
  totalRows: number;
  imported: number;
  skipped: number;
  errors: string[];
}

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async nextCategoryCode(): Promise<number> {
    const result = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('product_category_code_seq')::text AS nextval
    `;
    return parseInt(result[0]?.nextval ?? '1', 10);
  }

  /**
   * Helper: Parse Excel buffer to JSON records from first or specific sheet
   */
  private parseWorkbook(buffer: Buffer, sheetName?: string): Record<string, any>[] {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const targetSheet = sheetName || wb.SheetNames[0];
    const sheet = wb.Sheets[targetSheet];
    if (!sheet) {
      throw new BadRequestException(`Sheet "${targetSheet}" not found in uploaded Excel file`);
    }
    return XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
  }

  /**
   * Customer imports: supports (1) two columns without headers — name | phone — and
   * (2) headered templates (Customer Name, Mobile Number, …).
   */
  private extractCustomerImportRows(buffer: Buffer): CustomerImportRow[] {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      throw new BadRequestException('Uploaded file has no worksheets');
    }
    const sheet = wb.Sheets[sheetName];
    if (!sheet) {
      throw new BadRequestException(`Worksheet "${sheetName}" is empty or invalid`);
    }

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.length === 0) {
      return [];
    }

    const first = matrix[0] ?? [];
    const colA = String(first[0] ?? '').trim();
    const colB = String(first[1] ?? '').trim();

    if (isCustomerSpreadsheetHeaderRow(colA, colB)) {
      const keyed = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      return keyed
        .map((row) => mapKeyedCustomerRow(row))
        .filter((r): r is CustomerImportRow => r !== null);
    }

    return parseTwoColumnCustomerMatrix(matrix);
  }

  /**
   * Helper: Standardize Sri Lankan phone numbers
   */
  private normalizePhone(rawPhone: any): string | null {
    return normalizeImportPhone(rawPhone);
  }

  /**
   * 1. Import Staff Details (STAFF DETAILS.xlsx)
   */
  async importStaff(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    // Get default designation
    let defaultDesignation = await this.prisma.employeeDesignation.findFirst({
      where: { isActive: true },
    });
    if (!defaultDesignation) {
      defaultDesignation = await this.prisma.employeeDesignation.create({
        data: {
          name: 'Hairstylist / Staff',
          description: 'Salon service staff member',
          canPerformServices: true,
          isActive: true,
        },
      });
    }

    // Default section (Gents Section)
    const defaultSection = await this.prisma.section.findFirst({
      where: { code: 'GENTS' },
    });

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const memberNo = parseInt(String(row['Member No.'] || row['Member No'] || row['member_no'] || ''), 10);
      const fullName = String(row['Name'] || row['Full Name'] || '').trim();
      const initialsName = String(row['Name in Initials'] || '').trim();
      const nic = String(row['NIC'] || '').trim() || null;
      const joinedDateRaw = row['Joined Date'] || row['Join Date'];
      const exitDateRaw = row['Exit date'] || row['Exit Date'];

      if (!fullName) {
        result.skipped++;
        continue;
      }

      try {
        const joinDate = joinedDateRaw ? new Date(joinedDateRaw) : new Date();
        const exitDate = exitDateRaw ? new Date(exitDateRaw) : null;
        const isActive = !exitDate;

        // Check if employee with same NIC or Member No already exists
        const existing = await this.prisma.employee.findFirst({
          where: {
            OR: [
              ...(nic ? [{ nic }] : []),
              ...(!isNaN(memberNo) && memberNo > 0 ? [{ memberNo }] : []),
              { fullName: { equals: fullName, mode: 'insensitive' } },
            ],
          },
        });

        if (existing) {
          // Update details
          await this.prisma.employee.update({
            where: { id: existing.id },
            data: {
              memberNo: !isNaN(memberNo) ? memberNo : existing.memberNo,
              nameWithInitials: initialsName || existing.nameWithInitials,
              nic: nic || existing.nic,
              exitDate: exitDate || existing.exitDate,
              isActive,
              updatedById: operatorId,
            },
          });
          result.imported++;
          continue;
        }

        const employeeCode = `EMP-${String(memberNo || i + 1).padStart(3, '0')}`;
        const created = await this.prisma.employee.create({
          data: {
            employeeCode,
            memberNo: !isNaN(memberNo) ? memberNo : null,
            fullName,
            nameWithInitials: initialsName || null,
            nic,
            phone: null, // do not invent fake phone numbers
            joinDate: isNaN(joinDate.getTime()) ? new Date() : joinDate,
            exitDate: exitDate && !isNaN(exitDate.getTime()) ? exitDate : null,
            designationId: defaultDesignation.id,
            isActive,
            createdById: operatorId,
            updatedById: operatorId,
          },
        });

        // Assign to default section if available
        if (defaultSection) {
          await this.prisma.employeeSectionAssignment.create({
            data: {
              employeeId: created.id,
              sectionId: defaultSection.id,
              assignedById: operatorId,
            },
          });
        }

        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 2} (${fullName}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * 2. Import Retail Stock (RETAIL STOCK LIST.xlsx)
   */
  async importRetailStock(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    // Get or create Retail ProductCategory
    let retailCategory = await this.prisma.productCategory.findFirst({
      where: { name: 'Retail Products' },
    });
    if (!retailCategory) {
      retailCategory = await this.prisma.productCategory.create({
        data: {
          categoryCode: await this.nextCategoryCode(),
          name: 'Retail Products',
          description: 'Client retail merchandise and aftercare items',
          isActive: true,
          createdById: operatorId,
        },
      });
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = String(row['RETAIL'] || row['Product'] || row['Name'] || '').trim();
      const description = String(row['DESCRIPTION'] || '').trim() || null;
      const rawCost = String(row['BUYING PRICE'] || row['Buying Price'] || '0').replace(/[^0-9.]/g, '');
      const rawPrice = String(row['SELLING PRICE'] || row['Selling Price'] || '0').replace(/[^0-9.]/g, '');
      const rawQty = parseInt(String(row['BALANCE'] || row['QTY AS OF 2026/06/01'] || '0'), 10) || 0;

      if (!name) {
        result.skipped++;
        continue;
      }

      const costPrice = parseFloat(rawCost) || 0;
      const sellingPrice = parseFloat(rawPrice) || costPrice * 1.3 || 0;

      try {
        const sku = `RET-${String(i + 1).padStart(3, '0')}`;

        const existing = await this.prisma.product.findFirst({
          where: {
            OR: [
              { name: { equals: name, mode: 'insensitive' } },
              { sku },
            ],
          },
        });

        if (existing) {
          await this.prisma.product.update({
            where: { id: existing.id },
            data: {
              description: description || existing.description,
              costPrice: new Prisma.Decimal(costPrice.toFixed(2)),
              sellingPrice: new Prisma.Decimal(sellingPrice.toFixed(2)),
              currentStock: rawQty,
              productType: ProductType.RETAIL,
              updatedById: operatorId,
            },
          });
          result.imported++;
          continue;
        }

        await this.prisma.product.create({
          data: {
            sku,
            name,
            description,
            categoryId: retailCategory.id,
            productType: ProductType.RETAIL,
            sellingPrice: new Prisma.Decimal(sellingPrice.toFixed(2)),
            costPrice: new Prisma.Decimal(costPrice.toFixed(2)),
            currentStock: rawQty,
            minStockLevel: 3,
            isActive: true,
            createdById: operatorId,
            updatedById: operatorId,
          },
        });

        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 2} (${name}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * 3. Import Salon Use / Color Stock & Consumables (COLOR STOCK & GENERAL STOCK)
   */
  async importSalonStock(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    // Get or create Salon Use ProductCategory
    let salonCategory = await this.prisma.productCategory.findFirst({
      where: { name: 'Salon Internal Stock' },
    });
    if (!salonCategory) {
      salonCategory = await this.prisma.productCategory.create({
        data: {
          categoryCode: await this.nextCategoryCode(),
          name: 'Salon Internal Stock',
          description: 'Hair color shades, bleaches, developers and backbar items',
          isActive: true,
          createdById: operatorId,
        },
      });
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const brand = String(row['Brand Name'] || row['BRAND'] || '').trim() || null;
      const description = String(row['Description'] || row['DESCRIPTION'] || '').trim() || null;
      const color = String(row['Color'] || row['PRODUCT'] || row['Product'] || '').trim();
      const colorCode = String(row['Color Code'] || row['Color code'] || '').trim() || null;
      const rawQty = parseInt(String(row['Balance as of 31.03.2026'] || row['Monthly used'] || row['First Purchasing qnty'] || '0'), 10) || 0;

      if (!color && !description) {
        result.skipped++;
        continue;
      }

      const name = colorCode ? `${brand ? brand + ' ' : ''}${color} (${colorCode})` : (color || description || 'Salon Item');

      try {
        const sku = colorCode ? `COL-${colorCode.replace(/[^a-zA-Z0-9]/g, '-')}` : `GEN-${String(i + 1).padStart(3, '0')}`;

        const existing = await this.prisma.product.findFirst({
          where: {
            OR: [
              { sku },
              { name: { equals: name, mode: 'insensitive' } },
            ],
          },
        });

        if (existing) {
          await this.prisma.product.update({
            where: { id: existing.id },
            data: {
              brand: brand || existing.brand,
              colorCode: colorCode || existing.colorCode,
              isColorShade: Boolean(colorCode),
              productType: ProductType.SALON_USE,
              currentStock: rawQty,
              updatedById: operatorId,
            },
          });
          result.imported++;
          continue;
        }

        await this.prisma.product.create({
          data: {
            sku,
            name,
            description,
            brand,
            colorCode,
            isColorShade: Boolean(colorCode),
            categoryId: salonCategory.id,
            productType: ProductType.SALON_USE,
            sellingPrice: new Prisma.Decimal('0.00'), // Not sold directly to clients
            costPrice: new Prisma.Decimal('1000.00'),
            currentStock: rawQty,
            minStockLevel: 2,
            isActive: true,
            createdById: operatorId,
            updatedById: operatorId,
          },
        });

        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 2} (${name}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * 4. Import Services Catalog (SERVICES.xlsx or POS BILLS service list)
   */
  async importServices(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    // Get Sections
    const gentsSection = await this.prisma.section.findFirst({ where: { code: 'GENTS' } });
    const ladiesSection = await this.prisma.section.findFirst({ where: { code: 'LADIES' } });
    const defaultSection = gentsSection || ladiesSection;

    if (!defaultSection) {
      throw new BadRequestException('No active salon sections found to attach services');
    }

    // Default categories
    let gentsCat = await this.prisma.serviceCategory.findFirst({
      where: { sectionId: gentsSection?.id },
    });
    if (!gentsCat && gentsSection) {
      gentsCat = await this.prisma.serviceCategory.create({
        data: { name: 'General Gents Services', sectionId: gentsSection.id },
      });
    }

    let ladiesCat = await this.prisma.serviceCategory.findFirst({
      where: { sectionId: ladiesSection?.id },
    });
    if (!ladiesCat && ladiesSection) {
      ladiesCat = await this.prisma.serviceCategory.create({
        data: { name: 'General Ladies Services', sectionId: ladiesSection.id },
      });
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const serviceName = String(
        row['Service Name'] || row['Name'] || row['Product Name'] || row['Service'] || '',
      ).trim();
      const serviceCodeRaw = String(
        row['Service Code'] || row['Code'] || row['Barcode'] || '',
      ).trim();
      const rawPriceStr = String(
        row['Price (LKR)'] ||
        row['Price(LKR)'] ||
        row['Price'] ||
        row['Sales Price'] ||
        row['Rate'] ||
        '0',
      ).replace(/[^0-9.]/g, '');
      const rawPrice = parseFloat(rawPriceStr) || 0;

      const rawDurationStr = String(
        row['Duration (Mins)'] ||
        row['Duration(Mins)'] ||
        row['Duration'] ||
        row['Duration Minutes'] ||
        '30',
      ).replace(/[^0-9]/g, '');
      const rawDuration = parseInt(rawDurationStr, 10) || 30;
      const sectionName = String(row['Section'] || row['Gender'] || '').trim().toLowerCase();
      const categoryName = String(row['Category'] || '').trim();

      if (!serviceName) {
        result.skipped++;
        continue;
      }

      try {
        const isLadies = sectionName.includes('ladies') || serviceName.toLowerCase().includes('ladies');
        const targetSection = isLadies ? (ladiesSection || defaultSection) : (gentsSection || defaultSection);
        
        // Find or create exact category if specified
        let targetCat = isLadies ? (ladiesCat || gentsCat!) : (gentsCat || ladiesCat!);
        if (categoryName) {
          let foundCat = await this.prisma.serviceCategory.findFirst({
            where: {
              name: { equals: categoryName, mode: 'insensitive' },
              sectionId: targetSection.id,
            },
          });
          if (!foundCat) {
            foundCat = await this.prisma.serviceCategory.create({
              data: {
                name: categoryName,
                sectionId: targetSection.id,
              },
            });
          }
          targetCat = foundCat;
        }

        const serviceCode = serviceCodeRaw || `SRV-${serviceName.substring(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, '')}-${String(i + 1).padStart(3, '0')}`;

        // Find existing service by code or exact name within section
        const existing = await this.prisma.service.findFirst({
          where: {
            OR: [
              { serviceCode: { equals: serviceCode, mode: 'insensitive' } },
              {
                name: { equals: serviceName, mode: 'insensitive' },
                sectionId: targetSection.id,
              },
            ],
          },
        });

        if (existing) {
          await this.prisma.service.update({
            where: { id: existing.id },
            data: {
              name: serviceName,
              price: new Prisma.Decimal(rawPrice.toFixed(2)),
              durationMinutes: rawDuration,
              isActive: true,
              updatedById: operatorId,
            },
          });
          result.imported++;
          continue;
        }

        await this.prisma.service.create({
          data: {
            serviceCode: serviceCode.toUpperCase(),
            name: serviceName,
            price: new Prisma.Decimal(rawPrice.toFixed(2)),
            durationMinutes: rawDuration,
            sectionId: targetSection.id,
            categoryId: targetCat.id,
            isActive: true,
            createdById: operatorId,
            updatedById: operatorId,
          },
        });

        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 2} (${serviceName}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * 5. Import POS Past Month Bills (POS AUG FULL MONTH BILL.xlsx)
   * Deduplicates Customers by Phone, Maps Services to Gents/Ladies Sections, and records Invoices
   */
  async importPosBills(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    // Find Sections
    const gentsSection = await this.prisma.section.findFirst({ where: { code: 'GENTS' } });
    const ladiesSection = await this.prisma.section.findFirst({ where: { code: 'LADIES' } });
    const retailSection = await this.prisma.section.findFirst({ where: { code: 'RETAIL' } });

    if (!gentsSection || !ladiesSection) {
      throw new BadRequestException('Gents or Ladies business sections are not initialized in system');
    }

    // Default categories
    let gentsCat = await this.prisma.serviceCategory.findFirst({ where: { sectionId: gentsSection.id } });
    let ladiesCat = await this.prisma.serviceCategory.findFirst({ where: { sectionId: ladiesSection.id } });

    // Cache existing customers by phone
    const existingCustomers = await this.prisma.customer.findMany();
    const customerPhoneMap = new Map<string, string>();
    existingCustomers.forEach((c) => {
      customerPhoneMap.set(c.normalizedMobileNumber, c.id);
      customerPhoneMap.set(c.mobileNumber, c.id);
    });

    // Cache existing services by serviceCode
    const existingServices = await this.prisma.service.findMany();
    const serviceCodeMap = new Map<string, string>();
    existingServices.forEach((s) => {
      serviceCodeMap.set(s.serviceCode.toUpperCase(), s.id);
      serviceCodeMap.set(s.name.toLowerCase().trim(), s.id);
    });

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const invNo = String(row['Invoice No.'] || row['Invoice No'] || '').trim();
      const rawDate = row['Invoice Date'];
      const custName = String(row['Customer Name'] || 'Walk-in Client').trim();
      const rawContact = row['Contact No.'] || row['Contact No'] || row['Phone'];
      const itemName = String(row['Product Name'] || '').trim();
      const categoryStr = String(row['Category'] || '').trim();
      const barcode = String(row['Barcode'] || '').trim();
      const rawPrice = parseFloat(String(row['Sales Price'] || row['Price'] || '0')) || 0;

      if (!itemName) {
        result.skipped++;
        continue;
      }

      try {
        const phone = this.normalizePhone(rawContact);
        let customerId: string | null = null;

        // 1. Customer deduplication by phone
        if (phone) {
          if (customerPhoneMap.has(phone)) {
            customerId = customerPhoneMap.get(phone)!;
          } else {
            const customerCode = `CUS-${String(customerPhoneMap.size + 1).padStart(5, '0')}`;
            const newCust = await this.prisma.customer.create({
              data: {
                customerCode,
                fullName: custName !== 'Walk-in Client' ? custName : `Customer ${phone}`,
                mobileNumber: phone,
                normalizedMobileNumber: phone,
                notes: 'Imported from POS Historical Bill records',
                createdById: operatorId,
                updatedById: operatorId,
              },
            });
            customerId = newCust.id;
            customerPhoneMap.set(phone, customerId);
          }
        }

        // 2. Classify: Salon Service vs Retail Product
        const isRetail = categoryStr.toLowerCase().includes('retail');
        const isLadies = categoryStr.toLowerCase().includes('ladies') || itemName.toLowerCase().includes('ladies');

        if (!isRetail) {
          // Salon Service
          const targetSection = isLadies ? ladiesSection : gentsSection;
          const targetCat = isLadies ? (ladiesCat || gentsCat!) : (gentsCat || ladiesCat!);
          const srvCode = barcode ? `SRV-${barcode}` : `SRV-${itemName.substring(0, 4).toUpperCase()}-${i}`;

          let serviceId = serviceCodeMap.get(srvCode.toUpperCase()) || serviceCodeMap.get(itemName.toLowerCase());

          if (!serviceId) {
            const createdSrv = await this.prisma.service.create({
              data: {
                serviceCode: srvCode.toUpperCase(),
                name: itemName,
                price: new Prisma.Decimal(rawPrice.toFixed(2)),
                sectionId: targetSection.id,
                categoryId: targetCat.id,
                isActive: true,
                createdById: operatorId,
                updatedById: operatorId,
              },
            });
            serviceId = createdSrv.id;
            serviceCodeMap.set(srvCode.toUpperCase(), serviceId);
            serviceCodeMap.set(itemName.toLowerCase(), serviceId);
          }
        }

        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 2} (${itemName}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * 6. Import Customers Master (Hair_Avenue_Customers.csv / .xlsx)
   */
  async importCustomers(fileBuffer: Buffer, operatorId: string): Promise<ImportResult> {
    const rows = this.extractCustomerImportRows(fileBuffer);
    const result: ImportResult = {
      totalRows: rows.length,
      imported: 0,
      skipped: 0,
      errors: [],
    };

    // Cache existing normalized phone numbers
    const existingCustomers = await this.prisma.customer.findMany({
      select: { normalizedMobileNumber: true, id: true },
    });
    const phoneSet = new Set<string>(existingCustomers.map((c) => c.normalizedMobileNumber));

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const fullName = row.fullName.trim();
      const rawMobile = row.rawMobile.trim();
      const rawGender = (row.gender ?? '').toUpperCase().trim();
      const city = row.city ?? null;
      const notes = row.notes ?? null;

      if (!fullName && !rawMobile) {
        result.skipped++;
        continue;
      }

      if (!fullName) {
        result.errors.push(`Row ${i + 1}: Full name is required`);
        result.skipped++;
        continue;
      }

      const normalizedMobile = this.normalizePhone(rawMobile);

      if (!normalizedMobile) {
        result.errors.push(`Row ${i + 1} (${fullName}): Invalid phone number "${rawMobile}"`);
        result.skipped++;
        continue;
      }

      // Check duplicates against database and batch rows
      if (phoneSet.has(normalizedMobile)) {
        result.skipped++;
        continue;
      }

      const gender = ['MALE', 'FEMALE', 'OTHER'].includes(rawGender) ? (rawGender as any) : 'UNSPECIFIED';

      try {
        let customerCode: string;
        try {
          const [res] = await this.prisma.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('customer_code_seq') as nextval`;
          customerCode = `CUST-${String(res.nextval).padStart(5, '0')}`;
        } catch {
          const count = await this.prisma.customer.count();
          customerCode = `CUST-${String(count + 1).padStart(5, '0')}`;
        }

        await this.prisma.customer.create({
          data: {
            customerCode,
            fullName,
            mobileNumber: normalizedMobile,
            normalizedMobileNumber: normalizedMobile,
            gender,
            address: city,
            notes: notes ? `${notes} (Excel import)` : 'Imported via Customer Excel/CSV import',
            isActive: true,
            createdById: operatorId,
            updatedById: operatorId,
          },
        });

        phoneSet.add(normalizedMobile);
        result.imported++;
      } catch (err: any) {
        result.errors.push(`Row ${i + 1} (${fullName}): ${err.message}`);
        result.skipped++;
      }
    }

    return result;
  }

  /**
   * Serialized stock Excel import → draft Opening Stock or Quick Receive rows (no units until post/confirm).
   */
  async importSerializedStockDrafts(
    fileBuffer: Buffer,
    mode: 'opening' | 'quick',
    operatorId: string,
  ): Promise<ImportResult> {
    const rows = this.parseWorkbook(fileBuffer);
    const result: ImportResult = { totalRows: rows.length, imported: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const sku = String(row.SKU || row.sku || '').trim();
      const qty = parseInt(String(row.Quantity || row.quantity || '0'), 10);
      try {
        if (!sku) throw new Error('SKU is required');
        if (!Number.isInteger(qty) || qty < 1) throw new Error('Quantity must be a positive integer');

        const product = await this.prisma.product.findFirst({
          where: { sku: { equals: sku, mode: 'insensitive' }, productType: ProductType.RETAIL },
        });
        if (!product) throw new Error(`Unknown RETAIL SKU: ${sku}`);

        const unitCostRaw = row['Unit Purchase Cost'] ?? row.unitCost;
        const unitCost =
          unitCostRaw !== undefined && unitCostRaw !== ''
            ? new Prisma.Decimal(Number(unitCostRaw).toFixed(2))
            : null;

        if (mode === 'opening') {
          const dup = await this.prisma.openingStockEntry.findFirst({
            where: { productId: product.id, status: 'DRAFT' },
          });
          if (dup) throw new Error(`Draft opening stock already exists (${dup.entryNumber})`);

          const seq = await this.prisma.$queryRaw<{ nextval: string }[]>`
            SELECT nextval('opening_stock_entry_number_seq')::text AS nextval
          `;
          await this.prisma.openingStockEntry.create({
            data: {
              entryNumber: `OSK-${(seq[0]?.nextval ?? '1').padStart(5, '0')}`,
              productId: product.id,
              quantity: qty,
              unitCost,
              batchCode: String(row['Batch Number'] || row.batch || '').trim() || null,
              notes: String(row.Notes || row.notes || '').trim() || null,
              createdById: operatorId,
            },
          });
        } else {
          const seq = await this.prisma.$queryRaw<{ nextval: string }[]>`
            SELECT nextval('quick_stock_receive_number_seq')::text AS nextval
          `;
          await this.prisma.quickStockReceiveEntry.create({
            data: {
              receiveNumber: `QRC-${(seq[0]?.nextval ?? '1').padStart(5, '0')}`,
              productId: product.id,
              quantity: qty,
              unitCost,
              batchCode: String(row['Batch Number'] || row.batch || '').trim() || null,
              notes: String(row.Notes || row.notes || '').trim() || null,
              createdById: operatorId,
            },
          });
        }

        result.imported++;
      } catch (e: unknown) {
        result.skipped++;
        result.errors.push(`Row ${i + 2} (${sku || 'no-sku'}): ${(e as Error).message}`);
      }
    }

    return result;
  }
}
