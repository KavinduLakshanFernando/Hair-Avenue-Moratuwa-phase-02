import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RetailConfigService {
  constructor(private readonly config: ConfigService) {}

  /** Global serialized retail feature (default OFF). Pilot uses product.serializationMode too. */
  isSerializedInventoryEnabled(): boolean {
    const raw = this.config.get<string>('RETAIL_SERIALIZED_INVENTORY_ENABLED', 'false');
    return raw === 'true' || raw === '1';
  }

  allowLegacyRetailStockImport(): boolean {
    const env = this.config.get<string>('NODE_ENV', 'development');
    if (env === 'production') {
      return this.config.get<string>('ALLOW_LEGACY_RETAIL_STOCK_IMPORT', 'false') === 'true';
    }
    return this.config.get<string>('ALLOW_LEGACY_RETAIL_STOCK_IMPORT', 'false') === 'true';
  }

  /** Bypass opening stock / migration workflows (pilot only — always false in production). */
  allowDirectRetailUnitMint(): boolean {
    const env = this.config.get<string>('NODE_ENV', 'development');
    if (env === 'production') return false;
    return this.config.get<string>('ALLOW_DIRECT_RETAIL_UNIT_MINT', 'false') === 'true';
  }
}