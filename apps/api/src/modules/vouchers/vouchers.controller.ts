import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { VouchersService } from './vouchers.service';
import {
  IssuePaidVoucherDto,
  IssueFreeVoucherDto,
  ValidateVoucherDto,
  CancelVoucherDto,
  BlockVoucherDto,
  ReissueVoucherDto,
  UpdateVoucherPolicyDto,
  VoucherFilterDto,
  VoucherResponseDto,
  VoucherValidationResultDto,
  PrintableVoucherDto,
  VoucherSummaryKpiDto,
} from './dto';

@ApiTags('Vouchers & Gift Cards')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('vouchers')
export class VouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Get('config')
  @RequirePermissions('voucher.read')
  @ApiOperation({ summary: 'Get global voucher policy settings' })
  async getPolicy() {
    return this.vouchersService.getPolicy();
  }

  @Post('config')
  @RequirePermissions('voucher.manage_settings')
  @ApiOperation({ summary: 'Update global voucher policy settings' })
  async updatePolicy(
    @Body() dto: UpdateVoucherPolicyDto,
    @CurrentUser() user: CurrentUserDto,
  ) {
    return this.vouchersService.updatePolicy(dto, user.id);
  }

  @Get('reports/summary')
  @RequirePermissions('voucher.read')
  @ApiOperation({ summary: 'Voucher KPI summary statistics' })
  @ApiResponse({ status: 200, type: VoucherSummaryKpiDto })
  async getSummaryKpis(): Promise<VoucherSummaryKpiDto> {
    return this.vouchersService.getSummaryKpis();
  }

  @Post('paid/issue')
  @RequirePermissions('voucher.issue_paid')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Sell / issue a paid voucher with payment settlement' })
  @ApiResponse({ status: 201, type: VoucherResponseDto })
  async issuePaidVoucher(
    @Body() dto: IssuePaidVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.issuePaidVoucher(dto, user.id);
  }

  @Post('free/issue')
  @RequirePermissions('voucher.issue_free')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Issue an authorized free / complimentary voucher' })
  @ApiResponse({ status: 201, type: VoucherResponseDto })
  async issueFreeVoucher(
    @Body() dto: IssueFreeVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.issueFreeVoucher(dto, user.id);
  }

  @Post('validate')
  @RequirePermissions('voucher.redeem')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate voucher code at POS without consuming' })
  @ApiResponse({ status: 200, type: VoucherValidationResultDto })
  async validateVoucher(
    @Body() dto: ValidateVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherValidationResultDto> {
    return this.vouchersService.validateVoucher(dto, user.id);
  }

  @Get()
  @RequirePermissions('voucher.read')
  @ApiOperation({ summary: 'List and filter vouchers' })
  async findAll(@Query() filter: VoucherFilterDto) {
    return this.vouchersService.findAll(filter);
  }

  @Get(':id')
  @RequirePermissions('voucher.read')
  @ApiOperation({ summary: 'Get voucher by ID' })
  @ApiResponse({ status: 200, type: VoucherResponseDto })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<VoucherResponseDto> {
    return this.vouchersService.findById(id);
  }

  @Get(':id/print')
  @RequirePermissions('voucher.print')
  @ApiOperation({ summary: 'Get printable voucher slip data' })
  @ApiResponse({ status: 200, type: PrintableVoucherDto })
  async getPrintableVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
    @Query('isReprint') isReprint?: string,
  ): Promise<PrintableVoucherDto> {
    return this.vouchersService.getPrintableVoucher(id, user.id, isReprint === 'true');
  }

  @Post(':id/cancel')
  @RequirePermissions('voucher.cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an unredeemed voucher' })
  async cancelVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.cancelVoucher(id, dto, user.id);
  }

  @Post(':id/block')
  @RequirePermissions('voucher.block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block an active voucher' })
  async blockVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BlockVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.blockVoucher(id, dto, user.id);
  }

  @Post(':id/unblock')
  @RequirePermissions('voucher.block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a blocked voucher' })
  async unblockVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.unblockVoucher(id, user.id);
  }

  @Post(':id/reissue')
  @RequirePermissions('voucher.reissue')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reissue a replacement voucher with new sequential code' })
  async reissueVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReissueVoucherDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.reissueVoucher(id, dto, user.id);
  }

  @Post('payments/:paymentId/confirm')
  @RequirePermissions('voucher.manage_settings')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm pending bank transfer payment for a paid voucher' })
  async confirmPayment(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<VoucherResponseDto> {
    return this.vouchersService.confirmVoucherSalePayment(paymentId, user.id);
  }
}
