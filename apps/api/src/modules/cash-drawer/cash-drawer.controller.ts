import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CashDrawerMovementType } from '@prisma/client';
import { CashDrawerService } from './cash-drawer.service';
import {
  OpenCashDrawerDto,
  RecordCashMovementDto,
  CloseCashDrawerDto,
  ManagerCloseCashDrawerDto,
  CashDrawerFilterDto,
  CashDrawerSessionResponseDto,
  CashDrawerMovementResponseDto,
  CashDrawerBalanceResponseDto,
  CashDrawerCurrentResponseDto,
  CashDrawerReconciliationResponseDto,
  PaginatedSessionsResponseDto,
  CashDrawerConfigResponseDto,
  CashDrawerSessionSummaryResponseDto,
  CashDrawerMovementLedgerFilterDto,
  PaginatedMovementLedgerResponseDto,
  RecordCashCountDto,
  CashDrawerCountEventResponseDto,
} from './dto';
import { SubmitCardTerminalReconciliationDto } from './dto/submit-card-terminal-reconciliation.dto';
import { ReviewCardTerminalReconciliationDto } from './dto/review-card-terminal-reconciliation.dto';
import { CardTerminalReconciliationResponseDto } from './dto/card-terminal-reconciliation-response.dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Cash Drawer')
@ApiBearerAuth()
@Controller('cash-drawer')
export class CashDrawerController {
  constructor(private readonly cashDrawerService: CashDrawerService) {}

  @Get('current')
  @RequirePermissions('cash_drawer.read')
  @ApiOperation({
    summary: 'Get current active cash drawer session',
    description: 'Returns the active salon cash drawer session with real-time balance breakdown, or null if no session is open.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Current session status and details',
    type: CashDrawerCurrentResponseDto,
  })
  async getCurrentSession(): Promise<CashDrawerCurrentResponseDto> {
    return this.cashDrawerService.getCurrentSession();
  }

  @Get('config')
  @RequirePermissions('cash_drawer.read')
  @ApiOperation({ summary: 'Cash drawer policy configuration (expected float, currency, denominations)' })
  @ApiResponse({ status: HttpStatus.OK, type: CashDrawerConfigResponseDto })
  async getConfig(): Promise<CashDrawerConfigResponseDto> {
    return this.cashDrawerService.getDrawerPolicy();
  }

  @Post('open')
  @RequirePermissions('cash_drawer.open')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Open a new cash drawer session',
    description: 'Opens a new daily cash drawer session with manually counted opening float. Enforces single active session globally.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Cash drawer session successfully opened',
    type: CashDrawerSessionResponseDto,
  })
  async openDrawer(
    @Body() dto: OpenCashDrawerDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CashDrawerSessionResponseDto> {
    return this.cashDrawerService.openDrawer(user.id, dto);
  }

  @Get('balance')
  @RequirePermissions('cash_drawer.read')
  @ApiOperation({
    summary: 'Get real-time cash drawer balance',
    description: 'Calculates real-time expected cash balance (Opening + Cash In - Cash Out - Cash Drops) for the active session.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Active cash drawer balance breakdown',
    type: CashDrawerBalanceResponseDto,
  })
  async getBalance(): Promise<CashDrawerBalanceResponseDto> {
    return this.cashDrawerService.getBalance();
  }

  @Post('movements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record append-only cash movement',
    description: 'Record manual Cash In, Cash Out, or Cash Drop with overdraw protection and idempotency support.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Cash movement successfully recorded',
    type: CashDrawerMovementResponseDto,
  })
  async recordMovement(
    @Body() dto: RecordCashMovementDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CashDrawerMovementResponseDto> {
    // Dynamic permission validation based on movement type
    const requiredPermission =
      dto.type === CashDrawerMovementType.CASH_IN
        ? 'cash_drawer.record_cash_in'
        : dto.type === CashDrawerMovementType.CASH_OUT
        ? 'cash_drawer.record_cash_out'
        : 'cash_drawer.cash_drop';

    const isAdmin = user.roles && user.roles.includes('ADMIN');
    if (!isAdmin) {
      const normalize = (code: string) => code.replace(/[:_]/g, '.');
      const userPerms = (user.permissions || []).map(normalize);
      if (!userPerms.includes(normalize(requiredPermission))) {
        throw new ForbiddenException(
          `Access denied: required permission missing: ${requiredPermission}`,
        );
      }
    }

    return this.cashDrawerService.recordMovement(user.id, dto);
  }

  @Post('close')
  @RequirePermissions('cash_drawer.close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Standard cash drawer closing by opening cashier',
    description: 'Closes the active cash drawer session with physical count reconciliation and variance calculation. Restricted to opening cashier.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cash drawer session successfully closed with reconciliation report',
    type: CashDrawerReconciliationResponseDto,
  })
  async closeDrawer(
    @Body() dto: CloseCashDrawerDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CashDrawerReconciliationResponseDto> {
    return this.cashDrawerService.closeDrawer(user.id, dto);
  }

  @Post('manager-close')
  @RequirePermissions('cash_drawer.manager_override')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Emergency manager override close',
    description: 'Allows a manager to close another cashier active session with mandatory justification reason and full audit logging.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cash drawer session successfully closed via manager override',
    type: CashDrawerReconciliationResponseDto,
  })
  async managerCloseDrawer(
    @Body() dto: ManagerCloseCashDrawerDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CashDrawerReconciliationResponseDto> {
    return this.cashDrawerService.managerCloseDrawer(user.id, dto);
  }

  @Get('sessions')
  @RequirePermissions('cash_drawer.view_history')
  @ApiOperation({
    summary: 'List historical and active sessions',
    description: 'Retrieve paginated cash drawer sessions with status, cashier, and date range filters.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Paginated cash drawer sessions',
    type: PaginatedSessionsResponseDto,
  })
  async getSessions(
    @Query() filter: CashDrawerFilterDto,
  ): Promise<PaginatedSessionsResponseDto> {
    return this.cashDrawerService.getSessions(filter);
  }

  @Get('sessions/:id')
  @RequirePermissions('cash_drawer.view_history')
  @ApiOperation({
    summary: 'Get session details by ID',
    description: 'Retrieve full details of a specific cash drawer session.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cash drawer session details',
    type: CashDrawerSessionResponseDto,
  })
  async getSessionById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CashDrawerSessionResponseDto> {
    return this.cashDrawerService.getSessionById(id);
  }

  @Get('sessions/:id/movements')
  @RequirePermissions('cash_drawer.view_history')
  @ApiOperation({
    summary: 'Get session movement ledger',
    description: 'Retrieve all append-only cash movements recorded in a specific session.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of cash movements',
    type: [CashDrawerMovementResponseDto],
  })
  async getSessionMovements(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CashDrawerMovementResponseDto[]> {
    return this.cashDrawerService.getSessionMovements(id);
  }

  @Get('sessions/:id/movements/ledger')
  @RequirePermissions('cash_drawer.view_history')
  @ApiOperation({ summary: 'Paginated session movement ledger with running balance' })
  @ApiResponse({ status: HttpStatus.OK, type: PaginatedMovementLedgerResponseDto })
  async getSessionMovementLedger(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() filter: CashDrawerMovementLedgerFilterDto,
  ): Promise<PaginatedMovementLedgerResponseDto> {
    return this.cashDrawerService.getSessionMovementLedger(id, filter);
  }

  @Get('sessions/:id/summary')
  @RequirePermissions('cash_drawer.read')
  @ApiOperation({
    summary: 'Operational sales & collections summary for a session',
    description:
      'Section revenue is attributed from invoice lines linked via confirmed payments; cash collections are payment-method based.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CashDrawerSessionSummaryResponseDto })
  async getSessionSummary(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CashDrawerSessionSummaryResponseDto> {
    return this.cashDrawerService.getSessionSummary(id);
  }

  @Post('counts')
  @RequirePermissions('cash_drawer.read')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record mid-session physical cash count (audit only, does not adjust ledger)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: CashDrawerCountEventResponseDto })
  async recordCashCount(
    @Body() dto: RecordCashCountDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CashDrawerCountEventResponseDto> {
    return this.cashDrawerService.recordCashCount(user.id, dto);
  }

  @Get('sessions/:id/reconciliation')
  @RequirePermissions('cash_drawer.view_reconciliation')
  @ApiOperation({
    summary: 'Get session closing reconciliation report',
    description: 'Retrieve detailed closing reconciliation breakdown including counted cash, expected cash, and variance for a session.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Closing reconciliation breakdown',
    type: CashDrawerReconciliationResponseDto,
  })
  async getSessionReconciliation(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CashDrawerReconciliationResponseDto> {
    return this.cashDrawerService.getSessionReconciliation(id);
  }

  @Get('sessions/:id/card-reconciliations')
  @RequirePermissions('cash_drawer.view_reconciliation')
  @ApiOperation({ summary: 'List card terminal batch reconciliations for a drawer session' })
  @ApiResponse({ status: HttpStatus.OK, type: [CardTerminalReconciliationResponseDto] })
  async listSessionCardReconciliations(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CardTerminalReconciliationResponseDto[]> {
    return this.cashDrawerService.listSessionCardReconciliations(id);
  }

  @Post('sessions/:id/card-reconciliations')
  @RequirePermissions('cash_drawer.view_reconciliation')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Submit manual card terminal batch reconciliation',
    description:
      'Compares POS confirmed card totals for the terminal and period against machine-reported batch totals. Does not modify payment records.',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: CardTerminalReconciliationResponseDto })
  async submitCardTerminalReconciliation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitCardTerminalReconciliationDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CardTerminalReconciliationResponseDto> {
    return this.cashDrawerService.submitCardTerminalReconciliation(id, user.id, dto);
  }

  @Patch('card-reconciliations/:reconciliationId/review')
  @RequirePermissions('cash_drawer.manager_override')
  @ApiOperation({ summary: 'Admin review of a card terminal reconciliation mismatch' })
  @ApiResponse({ status: HttpStatus.OK, type: CardTerminalReconciliationResponseDto })
  async reviewCardTerminalReconciliation(
    @Param('reconciliationId', ParseUUIDPipe) reconciliationId: string,
    @Body() dto: ReviewCardTerminalReconciliationDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<CardTerminalReconciliationResponseDto> {
    return this.cashDrawerService.reviewCardTerminalReconciliation(reconciliationId, user.id, dto);
  }
}

