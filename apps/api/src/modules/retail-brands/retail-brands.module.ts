import { Module } from '@nestjs/common';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { ServicesModule } from '@/modules/services/services.module';
import { RetailBrandsService } from './retail-brands.service';
import { RetailBrandsController } from './retail-brands.controller';

@Module({
  imports: [DatabaseModule, AuthModule, ServicesModule],
  controllers: [RetailBrandsController],
  providers: [RetailBrandsService],
  exports: [RetailBrandsService],
})
export class RetailBrandsModule {}