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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerFilterDto,
  CustomerLookupQueryDto,
  ToggleCustomerStatusDto,
  CustomerResponseDto,
  PaginatedCustomerResponseDto,
  CustomerLookupItemDto,
  CustomerHistoryResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('lookup')
  @RequirePermissions('customers.lookup')
  @ApiOperation({
    summary: 'Fast customer lookup for POS and appointments',
    description: 'Lookup active customers by phone number, customer code, or full name. Disambiguates shared family numbers.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of matching active customer summaries',
    type: [CustomerLookupItemDto],
  })
  async lookup(@Query() query: CustomerLookupQueryDto): Promise<CustomerLookupItemDto[]> {
    return this.customersService.lookup(query);
  }

  @Get()
  @RequirePermissions('customers.read')
  @ApiOperation({
    summary: 'List customers with search and pagination',
    description: 'Retrieve paginated customer records across Gents, Ladies, Weddings, and Retail.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated customer list',
    type: PaginatedCustomerResponseDto,
  })
  async findAll(@Query() query: CustomerFilterDto): Promise<PaginatedCustomerResponseDto> {
    return this.customersService.findAll(query);
  }

  @Post()
  @RequirePermissions('customers.create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new customer',
    description: 'Create a customer profile in the central Customer Master with normalized phone and unique customer code.',
  })
  @ApiResponse({
    status: 201,
    description: 'Customer registered successfully',
    type: CustomerResponseDto,
  })
  async create(
    @Body() dto: CreateCustomerDto,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<CustomerResponseDto> {
    return this.customersService.create(dto, actor.id);
  }

  @Get(':id')
  @RequirePermissions('customers.read')
  @ApiOperation({
    summary: 'Get customer profile details by ID',
    description: 'Retrieve complete customer profile information, contact numbers, and preferences.',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer profile details',
    type: CustomerResponseDto,
  })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CustomerResponseDto> {
    return this.customersService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('customers.update')
  @ApiOperation({
    summary: 'Update customer details',
    description: 'Update customer personal information, phone number, and preferences. Records field diff in history.',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer updated successfully',
    type: CustomerResponseDto,
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<CustomerResponseDto> {
    return this.customersService.update(id, dto, actor.id);
  }

  @Patch(':id/status')
  @RequirePermissions('customers.manage_status')
  @ApiOperation({
    summary: 'Toggle customer active status',
    description: 'Activate or deactivate a customer record with an operational reason.',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer status updated successfully',
    type: CustomerResponseDto,
  })
  async toggleStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleCustomerStatusDto,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<CustomerResponseDto> {
    return this.customersService.toggleStatus(id, dto.isActive, dto.reason, actor.id);
  }

  @Get(':id/history')
  @RequirePermissions('customers.view_history')
  @ApiOperation({
    summary: 'View customer profile change history',
    description: 'Inspect modification log, field diffs, status changes, and actor attribution for a customer.',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer profile modification history',
    type: [CustomerHistoryResponseDto],
  })
  async findHistory(@Param('id', ParseUUIDPipe) id: string): Promise<CustomerHistoryResponseDto[]> {
    return this.customersService.findHistory(id);
  }
}

