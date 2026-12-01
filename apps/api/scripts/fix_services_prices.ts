import * as path from 'path';
import * as fs from 'fs';
import { PrismaClient } from '@prisma/client';
import { ImportsService } from '../src/modules/imports/imports.service';
import { PrismaService } from '../src/database/prisma.service';

const prisma = new PrismaClient();
const importsService = new ImportsService(prisma as any);

async function main() {
  const fileBuffer = fs.readFileSync(path.resolve(__dirname, '../../../Hair_Avenue_Services.xlsx'));
  console.log('Re-importing Hair_Avenue_Services.xlsx...');
  const res = await importsService.importServices(fileBuffer, 'system-fix');
  console.log('Import result:', res);

  // Check updated prices in DB
  const services = await prisma.service.findMany({
    take: 10,
    select: {
      serviceCode: true,
      name: true,
      price: true,
      category: { select: { name: true } },
      section: { select: { code: true } }
    }
  });
  console.log('Sample 10 services after update:');
  console.log(services.map(s => `${s.serviceCode} | ${s.name} | LKR ${s.price} | ${s.category?.name} (${s.section?.code})`));
}

main().finally(() => prisma.$disconnect());
