import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { SuppliersService } from './suppliers.service';
import {
  CreateSupplierDto,
  SupplierQueryDto,
  SupplierResponseDto,
  SupplierStatementDto,
  UpdateSupplierDto,
} from './dto/supplier.dto';

@ApiTags('Suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @RequirePermissions('suppliers.read')
  @ApiOperation({ summary: 'List all suppliers with outstanding balance totals' })
  async findAll(@Query() query: SupplierQueryDto): Promise<SupplierResponseDto[]> {
    return this.suppliersService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('suppliers.read')
  @ApiOperation({ summary: 'Get supplier profile and financial summary by ID' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<SupplierResponseDto> {
    return this.suppliersService.findById(id);
  }

  @Get(':id/statement')
  @RequirePermissions('suppliers.read', 'supplier_invoices.read')
  @ApiOperation({ summary: 'Get supplier chronological ledger statement of account' })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  async getStatement(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ): Promise<SupplierStatementDto> {
    return this.suppliersService.getStatement(id, fromDate, toDate);
  }

  @Post()
  @RequirePermissions('suppliers.create')
  @ApiOperation({ summary: 'Register a new supplier with contact & credit terms' })
  async create(
    @Body() dto: CreateSupplierDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierResponseDto> {
    return this.suppliersService.create(dto, user);
  }

  @Patch(':id')
  @RequirePermissions('suppliers.update')
  @ApiOperation({ summary: 'Update supplier details, contact info, or credit terms' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierResponseDto> {
    return this.suppliersService.update(id, dto, user);
  }

  @Patch(':id/status')
  @RequirePermissions('suppliers.manage_status')
  @ApiOperation({ summary: 'Toggle supplier status between ACTIVE and INACTIVE' })
  async toggleStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierResponseDto> {
    return this.suppliersService.toggleStatus(id, user);
  }

  @Delete(':id')
  @RequirePermissions('suppliers.delete')
  @ApiOperation({ summary: 'Delete a supplier if no financial invoices/payments exist' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.suppliersService.delete(id, user);
  }
}
