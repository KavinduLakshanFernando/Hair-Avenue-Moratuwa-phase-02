import { Prisma } from '@prisma/client';

/**
 * Allocates `quantity` consecutive unit sequences for a product inside an open transaction.
 * Returns the first and last sequence (inclusive).
 */
export async function allocateProductUnitSequences(
  tx: Prisma.TransactionClient,
  productId: string,
  quantity: number,
): Promise<{ first: bigint; last: bigint }> {
  if (quantity < 1) throw new Error('quantity must be positive');

  await tx.productUnitSequence.upsert({
    where: { productId },
    create: { productId, lastSequence: BigInt(0) },
    update: {},
  });

  const rows = await tx.$queryRaw<{ last_sequence: string }[]>`
    UPDATE product_unit_sequences
    SET last_sequence = last_sequence + ${quantity}::bigint
  WHERE product_id = ${productId}::text
    RETURNING last_sequence::text
  `;
  const last = BigInt(rows[0]?.last_sequence ?? quantity);
  const first = last - BigInt(quantity) + 1n;
  return { first, last };
}