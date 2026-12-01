import { Module } from '@nestjs/common';
import { EmployeesController } from './employees.controller';
import { DesignationsController } from './designations.controller';
import { EmployeesService } from './employees.service';
import { EmployeePerformanceService } from './employee-performance.service';
import { DesignationsService } from './designations.service';
import { AuthModule } from '@/modules/auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [EmployeesController, DesignationsController],
  providers: [EmployeesService, EmployeePerformanceService, DesignationsService],
  exports: [EmployeesService, EmployeePerformanceService, DesignationsService],
})
export class EmployeesModule {}

