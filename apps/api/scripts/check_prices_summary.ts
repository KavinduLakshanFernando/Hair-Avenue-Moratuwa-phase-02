import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const services = await prisma.service.findMany({
    select: {
      serviceCode: true,
      name: true,
      price: true,
    }
  });
  console.log(`Total services in DB: ${services.length}`);
  const zeroPrice = services.filter(s => Number(s.price) === 0);
  const nonZero = services.filter(s => Number(s.price) > 0);
  console.log(`Zero price services: ${zeroPrice.length}`);
  console.log(`Non-zero price services: ${nonZero.length}`);
  console.log('Sample zero price:', zeroPrice.slice(0, 5));
  console.log('Sample non-zero price:', nonZero.slice(0, 5));
}

main().finally(() => prisma.$disconnect());
