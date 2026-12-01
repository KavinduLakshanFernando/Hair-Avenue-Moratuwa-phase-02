import { Module } from '@nestjs/common';
import { ServicesController } from './services.controller';
import { ServicesService } from './services.service';
import { MediaStorageService } from './media-storage.service';
import { AuthModule } from '@/modules/auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ServicesController],
  providers: [ServicesService, MediaStorageService],
  exports: [ServicesService, MediaStorageService],
})
export class ServicesModule {}
