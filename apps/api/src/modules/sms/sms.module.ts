import { Module } from '@nestjs/common';
import { SmslenzClient } from './smslenz.client';
import { SmsService } from './sms.service';

@Module({
  providers: [SmslenzClient, SmsService],
  exports: [SmsService],
})
export class SmsModule {}