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
import { SupplierPaymentsService } from './supplier-payments.service';
import {
  CreateSupplierPaymentDto,
  ManageChequeDto,
  SupplierPaymentQueryDto,
  SupplierPaymentResponseDto,
} from './dto/supplier-payment.dto';

@ApiTags('Supplier Payments')
@ApiBearerAuth()
@Controller('supplier-payments')
export class SupplierPaymentsController {
  constructor(private readonly paymentsService: SupplierPaymentsService) {}

  @Get()
  @RequirePermissions('supplier_payments.read')
  @ApiOperation({ summary: 'List all supplier payment vouchers and settlement allocations' })
  async findAll(@Query() query: SupplierPaymentQueryDto): Promise<SupplierPaymentResponseDto[]> {
    return this.paymentsService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('supplier_payments.read')
  @ApiOperation({ summary: 'Get supplier payment by ID with allocation details' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<SupplierPaymentResponseDto> {
    return this.paymentsService.findById(id);
  }

  @Post()
  @RequirePermissions('supplier_payments.create')
  @ApiOperation({ summary: 'Disburse payment to supplier and allocate across open invoices' })
  async create(
    @Body() dto: CreateSupplierPaymentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierPaymentResponseDto> {
    return this.paymentsService.create(dto, user);
  }

  @Patch(':id/cheque-lifecycle')
  @RequirePermissions('supplier_payments.manage_cheque')
  @ApiOperation({ summary: 'Update cheque status: Clear or Bounce with allocation reversal' })
  async manageCheque(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManageChequeDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<SupplierPaymentResponseDto> {
    return this.paymentsService.manageCheque(id, dto, user);
  }
}
