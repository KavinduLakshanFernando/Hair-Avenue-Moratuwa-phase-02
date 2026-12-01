import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, RetailUnitBarcodeFormat } from '@prisma/client';
import { formatRetailUnitCode } from '../utils/retail-unit-code.util';
import { formatStructuredUnitBarcode } from '../utils/structured-unit-barcode.util';
import { allocateProductUnitSequences } from '../utils/product-unit-sequence.util';

export interface MintedUnitIdentity {
  unitCode: string;
  unitBarcode: string;
  unitSequence: bigint;
  barcodeFormat: RetailUnitBarcodeFormat;
}

@Injectable()
export class RetailBarcodeIdentityService {
  /**
   * Resolve hierarchical codes required for structured barcodes.
   * Uses persisted codes — renames do not change barcode prefix on existing units.
   */
  async loadProductBarcodeContext(tx: Prisma.TransactionClient, productId: string) {
    const product = await tx.product.findUnique({
      where: { id: productId },
      include: {
        category: { select: { categoryCode: true, name: true } },
        retailBrand: { select: { brandCode: true, name: true } },
      },
    });
    if (!product) throw new BadRequestException('Product not found');
    if (product.retailProductCode == null) {
      throw new BadRequestException(
        'Product has no retail product code. Save the product master before minting units.',
      );
    }
    if (!product.brandId || !product.retailBrand) {
      throw new BadRequestException('Product must be linked to a retail brand before minting units.');
    }
    return {
      categoryCode: product.category.categoryCode,
      brandCode: product.retailBrand.brandCode,
      productCode: product.retailProductCode,
      product,
    };
  }

  async mintIdentities(
    tx: Prisma.TransactionClient,
    productId: string,
    quantity: number,
    options?: { useLegacyHaRu?: boolean },
  ): Promise<MintedUnitIdentity[]> {
    if (options?.useLegacyHaRu) {
      return this.mintLegacyHaRu(tx, quantity);
    }

    const ctx = await this.loadProductBarcodeContext(tx, productId);
    const { first, last } = await allocateProductUnitSequences(tx, productId, quantity);
    const identities: MintedUnitIdentity[] = [];
    let seq = first;
    while (seq <= last) {
      const barcode = formatStructuredUnitBarcode(
        ctx.categoryCode,
        ctx.brandCode,
        ctx.productCode,
        seq,
      );
      identities.push({
        unitCode: barcode,
        unitBarcode: barcode,
        unitSequence: seq,
        barcodeFormat: RetailUnitBarcodeFormat.STRUCTURED,
      });
      seq += 1n;
    }
    return identities;
  }

  private async mintLegacyHaRu(tx: Prisma.TransactionClient, quantity: number): Promise<MintedUnitIdentity[]> {
    const identities: MintedUnitIdentity[] = [];
    for (let i = 0; i < quantity; i++) {
      const seqResult = await tx.$queryRaw<{ nextval: string }[]>`
        SELECT nextval('retail_unit_code_seq')::text AS nextval
      `;
      const seqNum = parseInt(seqResult[0]?.nextval ?? '1', 10);
      const code = formatRetailUnitCode(seqNum);
      identities.push({
        unitCode: code,
        unitBarcode: code,
        unitSequence: BigInt(seqNum),
        barcodeFormat: RetailUnitBarcodeFormat.HA_RU_LEGACY,
      });
    }
    return identities;
  }
}