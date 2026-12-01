import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module';
import { SmsModule } from '@/modules/sms/sms.module';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { SerializedRetailCheckoutService } from './serialized-retail-checkout.service';

@Module({
  imports: [AuthModule, SmsModule],
  controllers: [InvoicesController],
  providers: [InvoicesService, SerializedRetailCheckoutService],
  exports: [InvoicesService, SerializedRetailCheckoutService],
})
export class InvoicesModule {}

