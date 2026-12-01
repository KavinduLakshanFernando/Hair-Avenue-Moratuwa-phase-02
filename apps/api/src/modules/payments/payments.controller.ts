import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { PaymentsService } from './payments.service';
import {
  CollectCashPaymentDto,
  InitiateCardPaymentDto,
  ConfirmCardPaymentDto,
  InitiateBankTransferDto,
  ApproveBankTransferDto,
  RejectBankTransferDto,
  BankTransferFilterDto,
  PaymentResponseDto,
  PaymentReceiptResponseDto,
  InvoiceSettlementContextResponseDto,
  SettlePosMixedTenderDto,
  SettlePosMixedTenderResponseDto,
  PaymentSettlementFilterDto,
  PaymentSettlementSummaryDto,
  PaginatedPaymentListDto,
  PaymentSettlementDetailDto,
} from './dto';

@ApiTags('Payments & Settlement')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('settlements')
  @RequirePermissions('payments.read')
  @ApiOperation({
    summary: 'List payment settlements',
    description:
      'Backend-driven payment transaction ledger with section, method, mixed-invoice, date and status filters',
  })
  @ApiResponse({ status: 200, description: 'Paginated payment list', type: PaginatedPaymentListDto })
  async findPaymentSettlements(
    @Query() filter: PaymentSettlementFilterDto,
  ): Promise<PaginatedPaymentListDto> {
    return this.paymentsService.findPaymentSettlements(filter);
  }

  @Get('settlements/summary')
  @RequirePermissions('payments.read')
  @ApiOperation({
    summary: 'Payment settlement KPI summary',
    description: 'Authoritative collection totals for the active settlement filters',
  })
  @ApiResponse({ status: 200, description: 'Settlement KPI summary', type: PaymentSettlementSummaryDto })
  async getPaymentSettlementsSummary(
    @Query() filter: PaymentSettlementFilterDto,
  ): Promise<PaymentSettlementSummaryDto> {
    return this.paymentsService.getPaymentSettlementsSummary(filter);
  }

  @Get('settlements/:paymentId')
  @RequirePermissions('payments.read')
  @ApiOperation({
    summary: 'Payment settlement detail',
    description: 'Payment allocation detail with invoice context and audit trail',
  })
  @ApiResponse({ status: 200, description: 'Settlement detail', type: PaymentSettlementDetailDto })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getPaymentSettlementDetail(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ): Promise<PaymentSettlementDetailDto> {
    return this.paymentsService.getPaymentSettlementDetail(paymentId);
  }

  @Get('invoice/:invoiceId/context')
  @RequirePermissions('payments.read')
  @ApiOperation({
    summary: 'Get Invoice Settlement Context',
    description: 'Retrieves authoritative invoice balance, routing section, active drawer session, card terminals, and split tender history',
  })
  @ApiResponse({ status: 200, description: 'Settlement context retrieved', type: InvoiceSettlementContextResponseDto })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async getInvoiceSettlementContext(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<InvoiceSettlementContextResponseDto> {
    return this.paymentsService.getInvoiceSettlementContext(invoiceId);
  }

  @Post('cash')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('payments.collect_cash')
  @ApiOperation({
    summary: 'Collect Cash Payment',
    description: 'Collects an authoritative cash payment against an issued invoice with active cash drawer ledger integration',
  })
  @ApiResponse({ status: 201, description: 'Cash payment processed and confirmed', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Overpayment, inactive drawer session, or invalid invoice status' })
  @ApiResponse({ status: 422, description: 'Multi-section invoice settlement blocked (TBD-004 / D-015)' })
  async collectCashPayment(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: CollectCashPaymentDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.collectCashPayment(user.id, dto);
  }

  @Post('mixed-settle')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(
    'payments.collect_cash',
    'payments.initiate_card',
    'payments.confirm_card',
    'payments.initiate_bank_transfer',
  )
  @ApiOperation({
    summary: 'Settle POS mixed tender atomically',
    description:
      'Records cash (confirmed + drawer), card (confirmed), and bank transfer (pending) portions in a single transaction aligned to invoice outstanding balance.',
  })
  @ApiResponse({ status: 201, description: 'Mixed tender recorded', type: SettlePosMixedTenderResponseDto })
  @ApiResponse({ status: 400, description: 'Allocation mismatch, routing, or drawer validation failed' })
  async settlePosMixedTender(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: SettlePosMixedTenderDto,
  ): Promise<SettlePosMixedTenderResponseDto> {
    return this.paymentsService.settlePosMixedTender(user.id, dto, user);
  }

  @Post('card/initiate')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('payments.initiate_card')
  @ApiOperation({
    summary: 'Initiate Card Payment',
    description: 'Initiates a card settlement transaction routed to a section-assigned physical POS terminal',
  })
  @ApiResponse({ status: 201, description: 'Card payment initiated (PENDING terminal confirmation)', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid terminal, overpayment, or invalid invoice' })
  @ApiResponse({ status: 422, description: 'Multi-section invoice settlement blocked (TBD-004 / D-015)' })
  async initiateCardPayment(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: InitiateCardPaymentDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.initiateCardPayment(user.id, dto);
  }

  @Post('card/:paymentId/confirm')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.confirm_card')
  @ApiOperation({
    summary: 'Confirm Card Payment Approval',
    description: 'Attests physical card terminal approval reference and finalizes card payment settlement and official receipt',
  })
  @ApiResponse({ status: 200, description: 'Card payment confirmed and finalized', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Payment not in PENDING state or missing reference' })
  @ApiResponse({ status: 404, description: 'Payment record not found' })
  async confirmCardPayment(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: ConfirmCardPaymentDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.confirmCardPayment(paymentId, user.id, dto);
  }

  @Post('card/:paymentId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.initiate_card')
  @ApiOperation({
    summary: 'Cancel Pending Card Payment',
    description: 'Cancels a pending card payment attempt prior to terminal authorization',
  })
  @ApiResponse({ status: 200, description: 'Payment cancelled successfully', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Payment is not in PENDING state' })
  async cancelCardPayment(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() user: CurrentUserDto,
    @Body('reason') reason?: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.cancelCardPayment(paymentId, user.id, reason);
  }

  // -------------------------------------------------------------
  // Bank Transfer Endpoints
  // -------------------------------------------------------------

  @Post('bank-transfer')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('payments.initiate_bank_transfer')
  @ApiOperation({
    summary: 'Initiate Bank Transfer Payment',
    description: 'Records a pending bank transfer payment routed to a section-assigned bank account awaiting manager verification',
  })
  @ApiResponse({ status: 201, description: 'Bank transfer payment recorded in PENDING state', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid bank account, overpayment, or invalid invoice status' })
  @ApiResponse({ status: 409, description: 'Duplicate bank transfer reference detected' })
  @ApiResponse({ status: 422, description: 'Multi-section invoice settlement blocked (TBD-004 / D-015)' })
  async initiateBankTransfer(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: InitiateBankTransferDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.initiateBankTransfer(user.id, dto, user);
  }

  @Post('bank-transfers/:paymentId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.initiate_bank_transfer')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Upload Bank Transfer Slip Evidence',
    description: 'Attaches a verified supporting bank deposit slip or electronic receipt (PDF, JPEG, PNG, WebP up to 5MB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Evidence uploaded successfully', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid file signature or size exceeded' })
  @ApiResponse({ status: 404, description: 'Payment record not found' })
  async uploadBankTransferEvidence(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() user: CurrentUserDto,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.uploadBankTransferEvidence(paymentId, file, user.id);
  }

  @Get('bank-transfers/:paymentId/evidence')
  @RequirePermissions('payments.view_bank_evidence')
  @ApiOperation({
    summary: 'View Bank Transfer Slip Evidence',
    description: 'Securely downloads or views the supporting bank transfer deposit slip file',
  })
  @ApiResponse({ status: 200, description: 'Evidence file streamed' })
  @ApiResponse({ status: 404, description: 'Evidence not found' })
  async getBankTransferEvidence(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Res() res: Response,
  ): Promise<void> {
    const evidence = await this.paymentsService.getBankTransferEvidence(paymentId);
    res.setHeader('Content-Type', evidence.mimeType);
    res.setHeader('Content-Length', evidence.fileSize);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${evidence.originalName}"`,
    );
    res.send(evidence.buffer);
  }

  @Get('bank-transfers/pending')
  @RequirePermissions('payments.read_bank_transfers')
  @ApiOperation({
    summary: 'List Bank Transfer Queue',
    description: 'Retrieves bank transfer payments (pending, confirmed, or rejected) for the Manager verification queue',
  })
  @ApiResponse({ status: 200, description: 'Bank transfer queue retrieved' })
  async getPendingBankTransfers(
    @Query() filter: BankTransferFilterDto,
  ) {
    return this.paymentsService.getPendingBankTransfers(filter);
  }

  @Get('bank-transfers/:paymentId')
  @RequirePermissions('payments.review_bank_transfers')
  @ApiOperation({
    summary: 'Get Bank Transfer Payment Details',
    description: 'Retrieves complete bank transfer details, customer info, destination bank, and evidence metadata for manager review',
  })
  @ApiResponse({ status: 200, description: 'Bank transfer details retrieved', type: PaymentResponseDto })
  @ApiResponse({ status: 404, description: 'Payment record not found' })
  async getBankTransferById(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.getBankTransferById(paymentId);
  }

  @Post('bank-transfers/:paymentId/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.approve_bank_transfer')
  @ApiOperation({
    summary: 'Approve Bank Transfer Payment',
    description: 'Independently verifies bank credit and confirms payment using private Manager approval PIN, updating invoice settlement',
  })
  @ApiResponse({ status: 200, description: 'Bank transfer payment approved and confirmed', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Attestation missing or payment not pending' })
  @ApiResponse({ status: 401, description: 'Incorrect Manager approval PIN' })
  @ApiResponse({ status: 403, description: 'Maker-checker violation or PIN locked out' })
  @ApiResponse({ status: 409, description: 'Duplicate bank reference or concurrent invoice settlement race' })
  async approveBankTransfer(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() manager: CurrentUserDto,
    @Body() dto: ApproveBankTransferDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.approveBankTransfer(paymentId, manager.id, dto);
  }

  @Post('bank-transfers/:paymentId/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.reject_bank_transfer')
  @ApiOperation({
    summary: 'Reject Bank Transfer Payment',
    description: 'Rejects unverified or invalid bank transfer payment with mandatory justification reason and private Manager approval PIN',
  })
  @ApiResponse({ status: 200, description: 'Bank transfer payment rejected', type: PaymentResponseDto })
  @ApiResponse({ status: 400, description: 'Missing rejection reason or payment not pending' })
  @ApiResponse({ status: 401, description: 'Incorrect Manager approval PIN' })
  @ApiResponse({ status: 403, description: 'Maker-checker violation or PIN locked out' })
  async rejectBankTransfer(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() manager: CurrentUserDto,
    @Body() dto: RejectBankTransferDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.rejectBankTransfer(paymentId, manager.id, dto);
  }

  @Get('receipts/:receiptId')
  @RequirePermissions('payments.view_receipts')
  @ApiOperation({
    summary: 'Get Payment Receipt',
    description: 'Retrieves an official structured printable payment receipt slip by receipt ID',
  })
  @ApiResponse({ status: 200, description: 'Official payment receipt retrieved', type: PaymentReceiptResponseDto })
  @ApiResponse({ status: 404, description: 'Receipt not found' })
  async getReceiptById(
    @Param('receiptId', ParseUUIDPipe) receiptId: string,
  ): Promise<PaymentReceiptResponseDto> {
    return this.paymentsService.getReceiptById(receiptId);
  }

  @Get('invoice/:invoiceId/receipts')
  @RequirePermissions('payments.view_receipts')
  @ApiOperation({
    summary: 'Get Invoice Payment Receipts',
    description: 'Retrieves all official payment receipts issued against an invoice',
  })
  @ApiResponse({ status: 200, description: 'Invoice receipts list', type: [PaymentReceiptResponseDto] })
  async getInvoiceReceipts(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<PaymentReceiptResponseDto[]> {
    return this.paymentsService.getInvoiceReceipts(invoiceId);
  }

  @Get('invoice/:invoiceId/history')
  @RequirePermissions('payments.view_history')
  @ApiOperation({
    summary: 'Get Invoice Payment Transactions',
    description: 'Retrieves complete payment transaction history (cash & card, pending & confirmed) for an invoice',
  })
  @ApiResponse({ status: 200, description: 'Payment transaction history', type: [PaymentResponseDto] })
  async getInvoicePayments(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ): Promise<PaymentResponseDto[]> {
    return this.paymentsService.getInvoicePayments(invoiceId);
  }
}

