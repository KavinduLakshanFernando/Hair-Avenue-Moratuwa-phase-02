import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EmployeesService } from './employees.service';
import { EmployeePerformanceService } from './employee-performance.service';
import {
  CreateEmployeeDto,
  UpdateEmployeeDto,
  ToggleEmployeeStatusDto,
  EmployeeQueryDto,
  LinkUserAccountDto,
  EmployeeResponseDto,
  EmployeeDetailResponseDto,
  PaginatedEmployeesResponseDto,
  DesignationHistoryItemDto,
  BulkEmployeeValidateDto,
  BulkEmployeeValidateResponseDto,
  BulkEmployeeImportDto,
  BulkEmployeeImportResponseDto,
  DailyEmployeePerformanceResponseDto,
  EmployeePerformanceDailyQueryDto,
  EmployeePerformanceDetailQueryDto,
  EmployeePerformanceDetailResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employeesService: EmployeesService,
    private readonly employeePerformanceService: EmployeePerformanceService,
  ) {}

  @Get()
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'List employees with pagination, search, and filtering',
    description: 'Retrieve paginated employee master records filtered by designation, section, or active status.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated employee list',
    type: PaginatedEmployeesResponseDto,
  })
  async findAll(@Query() query: EmployeeQueryDto): Promise<PaginatedEmployeesResponseDto> {
    return this.employeesService.findAll(query);
  }

  @Get('hairdressers')
  @RequirePermissions('pos.access')
  @ApiOperation({
    summary: 'List active hairdressers',
    description: 'Retrieve all active employees designated as Hairdressers for POS styling or appointment bookings.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of active hairdressers',
    type: [EmployeeResponseDto],
  })
  async findHairdressers(): Promise<EmployeeResponseDto[]> {
    return this.employeesService.findHairdressers();
  }

  @Post()
  @RequirePermissions('employees.create')
  @ApiOperation({
    summary: 'Register a new employee',
    description: 'Create an employee record in the central Employee Master. Does not automatically create a login account.',
  })
  @ApiResponse({
    status: 201,
    description: 'Employee created successfully',
    type: EmployeeDetailResponseDto,
  })
  async create(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<EmployeeDetailResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.employeesService.create(dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Post('bulk/validate')
  @RequirePermissions('employees.create')
  @ApiOperation({
    summary: 'Validate employee records parsed from CSV or Excel file',
    description: 'Dry-run validation checking duplicate NICs, legacy member numbers, date formats, and profile completeness.',
  })
  @ApiResponse({
    status: 200,
    description: 'Bulk employee validation result',
    type: BulkEmployeeValidateResponseDto,
  })
  async validateBulk(
    @Body() dto: BulkEmployeeValidateDto,
  ): Promise<BulkEmployeeValidateResponseDto> {
    return this.employeesService.validateBulkImport(dto);
  }

  @Post('bulk/import')
  @RequirePermissions('employees.create')
  @ApiOperation({
    summary: 'Import employee records in bulk from CSV or Excel data',
    description: 'Atomically creates or updates employee master records with automatic code generation and transactional audit.',
  })
  @ApiResponse({
    status: 200,
    description: 'Bulk employee import result',
    type: BulkEmployeeImportResponseDto,
  })
  async importBulk(
    @Body() dto: BulkEmployeeImportDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<BulkEmployeeImportResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.employeesService.executeBulkImport(dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Get('performance/daily')
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'Daily employee performance statistics',
    description:
      'Issued invoice line sales attributed to performers for a Colombo business day, with payment and customer-type mix.',
  })
  @ApiResponse({ status: 200, type: DailyEmployeePerformanceResponseDto })
  async getDailyPerformance(
    @Query() query: EmployeePerformanceDailyQueryDto,
  ): Promise<DailyEmployeePerformanceResponseDto> {
    return this.employeePerformanceService.getDailyPerformance(query.date);
  }

  @Get('me/performance')
  @RequirePermissions('pos.access')
  @ApiOperation({
    summary: 'Own daily performer sales (cashier self-service)',
    description:
      'Issued invoice line totals attributed to the logged-in user’s linked employee for one Colombo business day.',
  })
  @ApiResponse({ status: 200, type: EmployeePerformanceDetailResponseDto })
  async getMyPerformance(
    @CurrentUser() user: CurrentUserDto,
    @Query() query: EmployeePerformanceDetailQueryDto,
  ): Promise<EmployeePerformanceDetailResponseDto> {
    return this.employeePerformanceService.getMyPerformanceDetail(user.id, query);
  }

  @Get(':id/performance')
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'Employee performance detail for a day or month',
  })
  @ApiResponse({ status: 200, type: EmployeePerformanceDetailResponseDto })
  async getEmployeePerformanceDetail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: EmployeePerformanceDetailQueryDto,
  ): Promise<EmployeePerformanceDetailResponseDto> {
    return this.employeePerformanceService.getEmployeePerformanceDetail(id, query);
  }

  @Get(':id')
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'Get employee details by ID',
    description: 'Retrieve complete employee profile, designation history, and linked user account.',
  })
  @ApiResponse({
    status: 200,
    description: 'Employee details',
    type: EmployeeDetailResponseDto,
  })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EmployeeDetailResponseDto> {
    return this.employeesService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('employees.update')
  @ApiOperation({
    summary: 'Update employee details',
    description: 'Update employee personal details, contact information, section assignments, or job designation.',
  })
  @ApiResponse({
    status: 200,
    description: 'Employee updated successfully',
    type: EmployeeDetailResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<EmployeeDetailResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.employeesService.update(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('employees.manage_status')
  @ApiOperation({
    summary: 'Toggle employee active status',
    description: 'Activate or suspend an employee record with an optional audit reason.',
  })
  @ApiResponse({
    status: 200,
    description: 'Employee status updated successfully',
    type: EmployeeDetailResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleEmployeeStatusDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<EmployeeDetailResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.employeesService.toggleStatus(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/link-account')
  @RequirePermissions('employees.update')
  @ApiOperation({
    summary: 'Link or unlink an operational user account',
    description: 'Associate an existing UserAccount with this Employee (enforcing 1-to-1 mapping), or pass null to unlink.',
  })
  @ApiResponse({
    status: 200,
    description: 'User account linked/unlinked successfully',
    type: EmployeeDetailResponseDto,
  })
  async linkUserAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: LinkUserAccountDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<EmployeeDetailResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.employeesService.linkUserAccount(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Get(':id/history')
  @RequirePermissions('employees.view_history')
  @ApiOperation({
    summary: 'Get designation transition history',
    description: 'Retrieve chronological career transition and designation changes for an employee.',
  })
  @ApiResponse({
    status: 200,
    description: 'Designation transition history',
    type: [DesignationHistoryItemDto],
  })
  async getDesignationHistory(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DesignationHistoryItemDto[]> {
    return this.employeesService.getDesignationHistory(id);
  }
}

