import * as path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const services = await prisma.service.findMany({
    take: 10,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      serviceCode: true,
      name: true,
      price: true,
      durationMinutes: true,
      category: { select: { name: true } },
      section: { select: { code: true, name: true } }
    }
  });
  console.log('Last 10 services in database:');
  console.dir(services, { depth: null });
}

main().finally(() => prisma.$disconnect());
