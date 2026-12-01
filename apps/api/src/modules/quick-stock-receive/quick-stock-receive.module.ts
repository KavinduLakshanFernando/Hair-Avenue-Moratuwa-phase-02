import { Module } from '@nestjs/common';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailUnitsModule } from '@/modules/retail-units/retail-units.module';
import { QuickStockReceiveService } from './quick-stock-receive.service';
import { QuickStockReceiveController } from './quick-stock-receive.controller';

@Module({
  imports: [DatabaseModule, AuthModule, RetailUnitsModule],
  controllers: [QuickStockReceiveController],
  providers: [QuickStockReceiveService],
  exports: [QuickStockReceiveService],
})
export class QuickStockReceiveModule {}