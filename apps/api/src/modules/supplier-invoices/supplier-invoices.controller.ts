import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { SupplierInvoicesService } from './supplier-invoices.service';
import {
  CancelSupplierInvoiceDto,
  CreateSupplierInvoiceDto,
  SupplierApAgingReportDto,
  SupplierInvoiceQueryDto,
  SupplierInvoiceResponseDto,
} from './dto/supplier-invoice.dto';

@ApiTags('Supplier Invoices')
@ApiBearerAuth()
@Controller('supplier-invoices')
export class SupplierInvoicesController {
  constructor(private readonly invoicesService: SupplierInvoicesService) {}

  @Get()
  @RequirePermissions('supplier_invoices.read')
  @ApiOperation({ summary: 'List supplier invoices with status, overdue and allocation details' })
  async findAll(@Query() query: SupplierInvoiceQueryDto): Promise<SupplierInvoiceResponseDto[]> {
    return this.invoicesService.findAll(query);
  }

  @Get('aging-report')
  @RequirePermissions('supplier_invoices.read')
  @ApiOperation({ summary: 'Get Accounts Payable aging report (Current, 1-30, 31-60, 60+ days)' })
  async getAgingReport(): Promise<SupplierApAgingReportDto> {
    return this.invoicesService.getAgingReport();
  }

  @Get(':id')
  @RequirePermissions('supplier_invoices.read')
  @ApiOperation({ summary: 'Get supplier invoice by ID' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<SupplierInvoiceResponseDto> {
    return this.invoicesService.findById(id);
  }

  @Post()
  @RequirePermissions('supplier_invoices.create')
  @ApiOperation({ summary: 'Record a new supplier bill / invoice liability' })
  async create(
    @Body() dto: CreateSupplierInvoiceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierInvoiceResponseDto> {
    return this.invoicesService.create(dto, user);
  }

  @Patch(':id/cancel')
  @RequirePermissions('supplier_invoices.cancel')
  @ApiOperation({ summary: 'Cancel an unpaid supplier invoice with justification' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSupplierInvoiceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierInvoiceResponseDto> {
    return this.invoicesService.cancel(id, dto, user);
  }
}
