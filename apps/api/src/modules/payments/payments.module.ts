import { Module, forwardRef } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { ManagerPinController } from './manager-pin.controller';
import { PaymentsService } from './payments.service';
import { ManagerApprovalPinService } from './services/manager-approval-pin.service';
import { EvidenceStorageService } from './services/evidence-storage.service';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { CashDrawerModule } from '@/modules/cash-drawer/cash-drawer.module';
import { PaymentRoutingModule } from '@/modules/payment-routing/payment-routing.module';
import { VouchersModule } from '@/modules/vouchers/vouchers.module';
import { InvoicesModule } from '@/modules/invoices/invoices.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    CashDrawerModule,
    PaymentRoutingModule,
    forwardRef(() => VouchersModule),
    InvoicesModule,
  ],
  controllers: [PaymentsController, ManagerPinController],
  providers: [PaymentsService, ManagerApprovalPinService, EvidenceStorageService],
  exports: [PaymentsService, ManagerApprovalPinService, EvidenceStorageService],
})
export class PaymentsModule {}
