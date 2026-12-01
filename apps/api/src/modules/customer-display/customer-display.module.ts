import { Module } from '@nestjs/common';
import { CustomerDisplayService } from './customer-display.service';
import { CustomerDisplayController } from './customer-display.controller';
import { CustomerDisplaySseHub } from './customer-display-sse.hub';
import { DatabaseModule } from '@/database/database.module';
import { CustomersModule } from '@/modules/customers/customers.module';

@Module({
  imports: [DatabaseModule, CustomersModule],
  controllers: [CustomerDisplayController],
  providers: [CustomerDisplayService, CustomerDisplaySseHub],
  exports: [CustomerDisplayService],
})
export class CustomerDisplayModule {}