import { Module } from '@nestjs/common';
import { OpeningStockEntriesService } from './opening-stock-entries.service';
import { OpeningStockEntriesController } from './opening-stock-entries.controller';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailUnitsModule } from '@/modules/retail-units/retail-units.module';

@Module({
  imports: [DatabaseModule, AuthModule, RetailUnitsModule],
  controllers: [OpeningStockEntriesController],
  providers: [OpeningStockEntriesService],
  exports: [OpeningStockEntriesService],
})
export class OpeningStockEntriesModule {}