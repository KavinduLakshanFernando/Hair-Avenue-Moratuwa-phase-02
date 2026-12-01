import { Module } from '@nestjs/common';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailUnitsModule } from '@/modules/retail-units/retail-units.module';
import { GrnController } from './grn.controller';
import { GrnService } from './grn.service';

@Module({
  imports: [DatabaseModule, AuthModule, RetailUnitsModule],
  controllers: [GrnController],
  providers: [GrnService],
  exports: [GrnService],
})
export class GrnModule {}
