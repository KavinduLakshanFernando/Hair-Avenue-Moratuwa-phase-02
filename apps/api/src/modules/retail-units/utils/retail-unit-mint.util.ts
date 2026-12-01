import { InventoryType, Prisma, RetailUnitLifecycle } from '@prisma/client';
import {
  allocateProductUnitSequences,
} from './product-unit-sequence.util';
import { formatStructuredUnitBarcode } from './structured-unit-barcode.util';
import { RetailBarcodeIdentityService } from '../services/retail-barcode-identity.service';

export interface MintUnitsParams {
  productId: string;
  quantity: number;
  inventoryType?: InventoryType;
  purchaseCostSnapshot: Prisma.Decimal | null;
  batchCode?: string | null;
  expiryDate?: Date | null;
  branchId?: string;
  openingStockEntryId?: string | null;
  quickReceiveEntryId?: string | null;
  migrationBatchId?: string | null;
  grnId?: string | null;
  grnItemId?: string | null;
  reason: string;
  actorId: string;
  /** Opening stock and trusted system uploads — sellable immediately without scan-verify. */
  verifyOnMint?: boolean;
}

const identityService = new RetailBarcodeIdentityService();

export async function mintRetailUnitsInTransaction(
  tx: Prisma.TransactionClient,
  params: MintUnitsParams,
): Promise<{ unitIds: string[]; unitCodes: string[] }> {
  const unitIds: string[] = [];
  const unitCodes: string[] = [];
  const branchId = params.branchId ?? 'MAIN';

  const identities = await identityService.mintIdentities(tx, params.productId, params.quantity);

  const verifyOnMint = params.verifyOnMint === true;
  const initialLifecycle = verifyOnMint
    ? RetailUnitLifecycle.VERIFIED_AVAILABLE
    : RetailUnitLifecycle.UNVERIFIED;
  const verifiedAt = verifyOnMint ? new Date() : null;

  for (const identity of identities) {
    const row = await tx.retailInventoryUnit.create({
      data: {
        unitCode: identity.unitCode,
        unitBarcode: identity.unitBarcode,
        unitSequence: identity.unitSequence,
        barcodeFormat: identity.barcodeFormat,
        productId: params.productId,
        inventoryType: params.inventoryType ?? InventoryType.RETAIL,
        lifecycle: initialLifecycle,
        verifiedAt,
        verifiedById: verifyOnMint ? params.actorId : null,
        purchaseCostSnapshot: params.purchaseCostSnapshot,
        batchCode: params.batchCode ?? null,
        expiryDate: params.expiryDate ?? null,
        branchId,
        openingStockEntryId: params.openingStockEntryId ?? null,
        quickReceiveEntryId: params.quickReceiveEntryId ?? null,
        migrationBatchId: params.migrationBatchId ?? null,
        grnId: params.grnId ?? null,
        grnItemId: params.grnItemId ?? null,
      },
    });

    await tx.retailUnitStatusHistory.create({
      data: {
        unitId: row.id,
        fromLifecycle: null,
        toLifecycle: initialLifecycle,
        reason: verifyOnMint ? `${params.reason} (system verified on mint)` : params.reason,
        actorId: params.actorId,
      },
    });

    unitIds.push(row.id);
    unitCodes.push(identity.unitCode);
  }

  return { unitIds, unitCodes };
}

export { allocateProductUnitSequences, formatStructuredUnitBarcode };