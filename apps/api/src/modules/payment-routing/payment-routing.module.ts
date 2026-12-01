import { Module } from '@nestjs/common';
import { PaymentRoutingController } from './payment-routing.controller';
import { PaymentRoutingService } from './payment-routing.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [PaymentRoutingController],
  providers: [PaymentRoutingService],
  exports: [PaymentRoutingService],
})
export class PaymentRoutingModule {}
