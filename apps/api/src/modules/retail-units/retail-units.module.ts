import { Module } from '@nestjs/common';
import { RetailUnitsService } from './retail-units.service';
import { RetailUnitsController } from './retail-units.controller';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailConfigService } from '@/config/retail.config';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [RetailUnitsController],
  providers: [RetailUnitsService, RetailConfigService],
  exports: [RetailUnitsService, RetailConfigService],
})
export class RetailUnitsModule {}