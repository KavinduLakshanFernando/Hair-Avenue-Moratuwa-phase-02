import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { ProductCategoriesService } from './product-categories.service';
import {
  CreateProductCategoryDto,
  UpdateProductCategoryDto,
  ToggleProductCategoryStatusDto,
  ProductCategoryFilterDto,
  ProductCategoryResponseDto,
} from './dto';
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Retail Product Categories')
@ApiBearerAuth()
@Controller('product-categories')
export class ProductCategoriesController {
  constructor(private readonly categoriesService: ProductCategoriesService) {}

  @Get()
  @RequireAnyPermissions(
    'product_categories.read',
    'products.read',
    'pos:operate',
    'pos.access',
  )
  @ApiOperation({
    summary: 'List product categories',
    description: 'Retrieve all retail product categories with optional active status filter and search term.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of product categories',
    type: [ProductCategoryResponseDto],
  })
  async findAll(@Query() filter: ProductCategoryFilterDto): Promise<ProductCategoryResponseDto[]> {
    return this.categoriesService.findAll(filter);
  }

  @Get(':id')
  @RequireAnyPermissions(
    'product_categories.read',
    'products.read',
    'pos:operate',
    'pos.access',
  )
  @ApiOperation({
    summary: 'Get product category by ID',
    description: 'Retrieve detailed category information and product counts.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product category details',
    type: ProductCategoryResponseDto,
  })
  async findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<ProductCategoryResponseDto> {
    return this.categoriesService.findById(id);
  }

  @Post()
  @RequirePermissions('product_categories.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create product category',
    description: 'Create a new independent retail product category.',
  })
  @ApiResponse({
    status: 201,
    description: 'Product category created successfully',
    type: ProductCategoryResponseDto,
  })
  async create(
    @Body() dto: CreateProductCategoryDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductCategoryResponseDto> {
    return this.categoriesService.create(dto, user);
  }

  @Patch(':id')
  @RequirePermissions('product_categories.manage')
  @ApiOperation({
    summary: 'Update product category',
    description: 'Update the name, description, or active state of an existing product category.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product category updated successfully',
    type: ProductCategoryResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProductCategoryDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductCategoryResponseDto> {
    return this.categoriesService.update(id, dto, user);
  }

  @Patch(':id/status')
  @RequirePermissions('product_categories.manage')
  @ApiOperation({
    summary: 'Toggle product category status',
    description: 'Activate or deactivate a product category.',
  })
  @ApiResponse({
    status: 200,
    description: 'Category status updated successfully',
    type: ProductCategoryResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleProductCategoryStatusDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductCategoryResponseDto> {
    return this.categoriesService.toggleStatus(id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('product_categories.manage')
  @ApiOperation({
    summary: 'Delete product category',
    description: 'Delete a product category if it has no associated products.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product category deleted successfully',
  })
  async delete(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.categoriesService.delete(id, user);
  }
}

