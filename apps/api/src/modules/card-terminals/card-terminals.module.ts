import { Module } from '@nestjs/common';
import { CardTerminalsController } from './card-terminals.controller';
import { CardTerminalsService } from './card-terminals.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [CardTerminalsController],
  providers: [CardTerminalsService],
  exports: [CardTerminalsService],
})
export class CardTerminalsModule {}
