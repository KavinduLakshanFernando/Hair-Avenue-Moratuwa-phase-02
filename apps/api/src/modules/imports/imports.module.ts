import { Module } from '@nestjs/common';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { AuthModule } from '@/modules/auth/auth.module';
import { RetailUnitsModule } from '@/modules/retail-units/retail-units.module';

@Module({
  imports: [AuthModule, RetailUnitsModule],
  controllers: [ImportsController],
  providers: [ImportsService],
  exports: [ImportsService],
})
export class ImportsModule {}

