import { Module } from '@nestjs/common';
import { RetailStockMigrationService } from './retail-stock-migration.service';
import { RetailStockMigrationController } from './retail-stock-migration.controller';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailUnitsModule } from '@/modules/retail-units/retail-units.module';

@Module({
  imports: [DatabaseModule, AuthModule, RetailUnitsModule],
  controllers: [RetailStockMigrationController],
  providers: [RetailStockMigrationService],
  exports: [RetailStockMigrationService],
})
export class RetailStockMigrationModule {}