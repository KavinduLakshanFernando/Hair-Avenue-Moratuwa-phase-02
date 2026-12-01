import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { BankAccountsService } from './bank-accounts.service';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
  BankAccountFilterDto,
  ChangeBankAccountStatusDto,
  BankAccountResponseDto,
  PaginatedBankAccountsResponseDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '../../common/decorators/require-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Bank Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('bank-accounts')
export class BankAccountsController {
  constructor(private readonly bankAccountsService: BankAccountsService) {}

  @Get()
  @RequireAnyPermissions(
    'bank_accounts.read',
    'payment_routing.read',
    'payments.initiate_bank_transfer',
    'pos:operate',
  )
  @ApiOperation({ summary: 'List and search bank accounts with masked account numbers' })
  @ApiResponse({ status: 200, type: PaginatedBankAccountsResponseDto })
  async findAll(@Query() filter: BankAccountFilterDto): Promise<PaginatedBankAccountsResponseDto> {
    return this.bankAccountsService.findAll(filter);
  }

  @Get(':id')
  @RequirePermissions('bank_accounts.read')
  @ApiOperation({ summary: 'Get bank account details by ID' })
  @ApiResponse({ status: 200, type: BankAccountResponseDto })
  @ApiResponse({ status: 404, description: 'Bank account not found' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<BankAccountResponseDto> {
    return this.bankAccountsService.findById(id);
  }

  @Post()
  @RequirePermissions('bank_accounts.create')
  @ApiOperation({ summary: 'Create a new salon business bank account' })
  @ApiResponse({ status: 201, type: BankAccountResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Duplicate account number at bank' })
  async create(
    @Body() dto: CreateBankAccountDto,
    @CurrentUser() user: any,
  ): Promise<BankAccountResponseDto> {
    return this.bankAccountsService.create(dto, user?.sub || user?.id);
  }

  @Patch(':id')
  @RequirePermissions('bank_accounts.update')
  @ApiOperation({ summary: 'Update bank account details' })
  @ApiResponse({ status: 200, type: BankAccountResponseDto })
  @ApiResponse({ status: 404, description: 'Bank account not found' })
  @ApiResponse({ status: 409, description: 'Duplicate account number at bank' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBankAccountDto,
    @CurrentUser() user: any,
  ): Promise<BankAccountResponseDto> {
    return this.bankAccountsService.update(id, dto, user?.sub || user?.id);
  }

  @Patch(':id/status')
  @RequirePermissions('bank_accounts.manage_status')
  @ApiOperation({ summary: 'Activate or deactivate a bank account' })
  @ApiResponse({ status: 200, type: BankAccountResponseDto })
  @ApiResponse({ status: 404, description: 'Bank account not found' })
  async changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeBankAccountStatusDto,
    @CurrentUser() user: any,
  ): Promise<BankAccountResponseDto> {
    return this.bankAccountsService.changeStatus(id, dto, user?.sub || user?.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('bank_accounts.update')
  @ApiOperation({ summary: 'Safely delete an unreferenced bank account' })
  @ApiResponse({ status: 200, description: 'Bank account deleted successfully' })
  @ApiResponse({ status: 404, description: 'Bank account not found' })
  @ApiResponse({ status: 409, description: 'Bank account is in active use' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ): Promise<{ success: boolean; message: string }> {
    return this.bankAccountsService.delete(id, user?.sub || user?.id);
  }
}
