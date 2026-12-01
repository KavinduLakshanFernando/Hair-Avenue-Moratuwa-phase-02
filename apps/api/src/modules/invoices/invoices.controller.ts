import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { InvoicesService } from './invoices.service';
import {
  ConvertAppointmentToInvoiceDto,
  CreateInvoiceDraftDto,
  InvoiceFilterDto,
  InvoiceListResponseDto,
  InvoiceResponseDto,
  IssueInvoiceDto,
  PrintableInvoiceResponseDto,
  ReleaseRetailHoldsDto,
  UpdateInvoiceDraftDto,
  VoidInvoiceDto,
  CorrectCompletedLineEmployeeDto,
} from './dto';

@ApiTags('Invoices & POS')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('invoices.create')
  @ApiOperation({
    summary: 'Create POS Draft Invoice',
    description: 'Creates a new draft invoice with validated service lines, performer eligibility, and sequential invoice number',
  })
  @ApiResponse({ status: 201, description: 'Draft invoice created successfully', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed or ineligible performer/service' })
  @ApiResponse({ status: 404, description: 'Customer, service, or performer not found' })
  async createDraft(
    @Body() dto: CreateInvoiceDraftDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.createDraft(dto, user.id);
  }

  @Get()
  @RequirePermissions('invoices.read')
  @ApiOperation({
    summary: 'List & Search Invoices',
    description: 'Retrieves a paginated list of invoices with multi-criteria filtering by customer, status, section, dates, and search text',
  })
  @ApiResponse({ status: 200, description: 'List of invoices retrieved', type: InvoiceListResponseDto })
  async findAll(@Query() filter: InvoiceFilterDto): Promise<InvoiceListResponseDto> {
    return this.invoicesService.findAll(filter);
  }

  @Get(':id/public-ebill')
  @Public()
  @SkipThrottle({ default: true, auth: true })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Public Customer E-Bill Data',
    description: 'Returns customer-facing printable invoice details for SMS e-bill links without requiring cashier authentication',
  })
  @ApiResponse({ status: 200, description: 'Customer E-Bill data retrieved', type: PrintableInvoiceResponseDto })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async getPublicEBill(@Param('id', ParseUUIDPipe) id: string): Promise<PrintableInvoiceResponseDto> {
    return this.invoicesService.getPrintableInvoice(id);
  }

  @Patch(':id/lines/:lineId/employee')
  @RequirePermissions('invoices.correct_completed_employee')
  @ApiOperation({
    summary: 'Correct employee on completed sale line',
    description:
      'Changes performer attribution on a single issued invoice service line. Does not modify prices, payments, or cash drawer movements.',
  })
  @ApiResponse({ status: 200, description: 'Employee correction applied', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Invoice or line not eligible for correction' })
  @ApiResponse({ status: 404, description: 'Invoice or line not found' })
  @ApiResponse({ status: 409, description: 'Stale expected performer (concurrent correction)' })
  async correctCompletedLineEmployee(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Body() dto: CorrectCompletedLineEmployeeDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.correctCompletedLineEmployee(id, lineId, dto, user.id);
  }

  @Get(':id')
  @RequirePermissions('invoices.read')
  @ApiOperation({
    summary: 'Get Invoice Details by ID',
    description: 'Returns full invoice details, snapshots of service lines, performer attributions, and change history',
  })
  @ApiResponse({ status: 200, description: 'Invoice retrieved successfully', type: InvoiceResponseDto })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<InvoiceResponseDto> {
    return this.invoicesService.findById(id);
  }

  @Get(':id/printable')
  @RequirePermissions('invoices.read', 'invoices.print')
  @ApiOperation({
    summary: 'Get Printable Invoice Data',
    description: 'Returns complete invoice data with salon branding and disclaimers suitable for browser printing or thermal receipt export',
  })
  @ApiResponse({ status: 200, description: 'Printable invoice data', type: PrintableInvoiceResponseDto })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async getPrintableInvoice(@Param('id', ParseUUIDPipe) id: string): Promise<PrintableInvoiceResponseDto> {
    return this.invoicesService.getPrintableInvoice(id);
  }

  @Patch(':id/draft')
  @RequirePermissions('invoices.update_draft')
  @ApiOperation({
    summary: 'Update Draft Invoice',
    description: 'Updates lines, notes, or customer reference on a DRAFT invoice. Rejected if invoice is already ISSUED or VOID',
  })
  @ApiResponse({ status: 200, description: 'Draft invoice updated', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Invoice cannot be modified (not in DRAFT status)' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async updateDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInvoiceDraftDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.updateDraft(id, dto, user.id);
  }

  @Post(':id/issue')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('invoices.issue')
  @ApiOperation({
    summary: 'Finalize and Issue Invoice',
    description: 'Transitions DRAFT invoice to ISSUED with concurrency-safe advisory lock. Payment status remains UNPAID until payment settlement is posted',
  })
  @ApiResponse({ status: 200, description: 'Invoice issued successfully', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Invoice cannot be issued (no lines or invalid status)' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async issueInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueInvoiceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.issueInvoice(id, dto, user.id);
  }

  @Post(':id/resend-customer-sms')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('invoices.issue')
  @ApiOperation({
    summary: 'Resend customer invoice SMS',
    description:
      'Sends the invoice + e-bill link SMS again for an ISSUED invoice (e.g. after fixing SMSlenz sender ID)',
  })
  @ApiResponse({
    status: 200,
    description: 'SMS dispatch result',
    schema: { properties: { sent: { type: 'boolean' }, message: { type: 'string' } } },
  })
  async resendCustomerSms(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ sent: boolean; message: string }> {
    return this.invoicesService.resendCustomerInvoiceSms(id, user.id);
  }

  @Post(':id/release-retail-holds')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('invoices.update')
  @ApiOperation({
    summary: 'Release serialized unit reservations',
    description:
      'Releases RESERVED retail units when POS checkout failed or cart changed. Allowed only while invoice is unpaid with no confirmed payments.',
  })
  async releaseRetailHolds(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReleaseRetailHoldsDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ released: boolean }> {
    return this.invoicesService.releaseRetailHoldsIfUnpaid(id, user.id, dto.reason);
  }

  @Post(':id/finalize-retail-sale')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('invoices.update')
  @ApiOperation({
    summary: 'Finalize serialized retail on paid invoice',
    description:
      'Marks RESERVED serialized units as SOLD for a fully paid invoice. Safe to retry (idempotent).',
  })
  async finalizeSerializedRetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ finalized: boolean }> {
    return this.invoicesService.finalizeSerializedRetailIfPaid(id, user.id);
  }

  @Post(':id/void')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('invoices.void')
  @ApiOperation({
    summary: 'Void Invoice',
    description: 'Voids an issued or draft invoice with mandatory reason (min 5 chars). Records audit log and void timestamps',
  })
  @ApiResponse({ status: 200, description: 'Invoice voided successfully', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Invoice already voided or reason invalid' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async voidInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidInvoiceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.voidInvoice(id, dto, user.id);
  }

  @Post('from-appointment/:appointmentId')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('invoices.create')
  @ApiOperation({
    summary: 'Convert Appointment to Invoice Draft',
    description: 'Idempotently converts booked services and performers from an appointment into a POS draft invoice',
  })
  @ApiResponse({ status: 201, description: 'Draft invoice converted from appointment', type: InvoiceResponseDto })
  @ApiResponse({ status: 400, description: 'Appointment has no booked services or is cancelled' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  @ApiResponse({ status: 409, description: 'Appointment already has an issued invoice' })
  async convertAppointment(
    @Param('appointmentId', ParseUUIDPipe) appointmentId: string,
    @Body() dto: ConvertAppointmentToInvoiceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InvoiceResponseDto> {
    return this.invoicesService.convertAppointment(appointmentId, dto, user.id);
  }
}
