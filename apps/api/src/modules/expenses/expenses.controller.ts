import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { ExpensesService } from './expenses.service';
import {
  CreateExpenseCategoryDto,
  UpdateExpenseCategoryDto,
  ExpenseCategoryResponseDto,
  CreateExpenseDto,
  ExpenseFilterDto,
  ExpenseResponseDto,
  ExpensesListResponseDto,
} from './dto';

@ApiTags('Expenses & Operational Costs')
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  /* ========================================================================
     Expense Categories Endpoints
     ======================================================================== */

  @Get('categories')
  @RequireAnyPermissions(
    'expenses.read',
    'expenses.create',
    'expenses.categories.manage',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  )
  @ApiOperation({ summary: 'List all operational expense categories with spend totals' })
  @ApiResponse({ status: 200, type: [ExpenseCategoryResponseDto] })
  async findAllCategories(): Promise<ExpenseCategoryResponseDto[]> {
    return this.expensesService.findAllCategories();
  }

  @Post('categories')
  @RequirePermissions('expenses.categories.manage')
  @ApiOperation({ summary: 'Create a new operational expense category' })
  @ApiResponse({ status: 201, type: ExpenseCategoryResponseDto })
  async createCategory(
    @Body() dto: CreateExpenseCategoryDto,
  ): Promise<ExpenseCategoryResponseDto> {
    return this.expensesService.createCategory(dto);
  }

  @Patch('categories/:id')
  @RequirePermissions('expenses.categories.manage')
  @ApiOperation({ summary: 'Update or toggle an expense category' })
  @ApiResponse({ status: 200, type: ExpenseCategoryResponseDto })
  async updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateExpenseCategoryDto,
  ): Promise<ExpenseCategoryResponseDto> {
    return this.expensesService.updateCategory(id, dto);
  }

  /* ========================================================================
     Expenses Endpoints
     ======================================================================== */

  @Get()
  @RequireAnyPermissions(
    'expenses.read',
    'expenses.create',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  )
  @ApiOperation({ summary: 'List and filter recorded operational expenses' })
  @ApiResponse({ status: 200, type: ExpensesListResponseDto })
  async findAll(@Query() filter: ExpenseFilterDto): Promise<ExpensesListResponseDto> {
    return this.expensesService.findAll(filter);
  }

  @Get(':id')
  @RequireAnyPermissions(
    'expenses.read',
    'expenses.create',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  )
  @ApiOperation({ summary: 'Get single expense details by ID' })
  @ApiResponse({ status: 200, type: ExpenseResponseDto })
  async findById(@Param('id') id: string): Promise<ExpenseResponseDto> {
    return this.expensesService.findById(id);
  }

  @Post()
  @RequireAnyPermissions(
    'expenses.create',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  )
  @ApiOperation({ summary: 'Record a new salon expense with cash drawer linkage' })
  @ApiResponse({ status: 201, type: ExpenseResponseDto })
  async create(
    @Body() dto: CreateExpenseDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ExpenseResponseDto> {
    return this.expensesService.create(dto, user.id);
  }
}

