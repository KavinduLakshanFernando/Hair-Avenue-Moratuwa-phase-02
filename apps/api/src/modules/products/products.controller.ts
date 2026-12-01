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
  ApiQuery,
} from '@nestjs/swagger';
import { ProductsService } from './products.service';
import {
  CreateProductDto,
  UpdateProductDto,
  UpdateProductPriceDto,
  ToggleProductStatusDto,
  ProductFilterDto,
  ProductResponseDto,
  PaginatedProductsResponseDto,
  ProductStockLifecycleResponseDto,
  GenerateProductBarcodeResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Retail Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @RequirePermissions('products.read')
  @ApiOperation({
    summary: 'List and filter retail products',
    description: 'Retrieve paginated products with search by name/SKU/barcode/brand, category, active status, and stock level filters.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of products',
    type: PaginatedProductsResponseDto,
  })
  async findAll(@Query() filter: ProductFilterDto): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAll(filter);
  }

  @Get('lookup')
  @RequirePermissions('products.read')
  @ApiOperation({
    summary: 'Lookup product by SKU or barcode',
    description: 'Fast barcode scanner or manual SKU lookup returning single product details.',
  })
  @ApiQuery({
    name: 'code',
    description: 'Exact SKU code or retail barcode',
    example: 'SHAM-001',
    required: true,
  })
  @ApiResponse({
    status: 200,
    description: 'Product found',
    type: ProductResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Product not found',
  })
  async lookup(@Query('code') code: string): Promise<ProductResponseDto> {
    return this.productsService.lookup(code);
  }

  @Get(':id/stock-lifecycle')
  @RequirePermissions('products.read')
  @ApiOperation({
    summary: 'SKU stock lifecycle for retail POS readiness',
    description:
      'Quantity-based lifecycle (not per physical unit): opening stock, barcode presence, and whether POS may sell this SKU.',
  })
  @ApiResponse({ status: 200, type: ProductStockLifecycleResponseDto })
  async getStockLifecycle(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ProductStockLifecycleResponseDto> {
    return this.productsService.getStockLifecycle(id);
  }

  @Post(':id/generate-barcode')
  @RequirePermissions('products.update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate or retain SKU barcode',
    description:
      'Assigns one salon-internal EAN-13 style barcode per product SKU when missing. Does not create per-bottle identifiers.',
  })
  @ApiResponse({ status: 200, type: GenerateProductBarcodeResponseDto })
  async generateBarcode(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<GenerateProductBarcodeResponseDto> {
    return this.productsService.generateSkuBarcode(id, user);
  }

  @Get(':id')
  @RequirePermissions('products.read')
  @ApiOperation({
    summary: 'Get product by ID',
    description: 'Retrieve complete product details, current stock quantity, and pricing.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product details',
    type: ProductResponseDto,
  })
  async findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<ProductResponseDto> {
    return this.productsService.findById(id);
  }

  @Post()
  @RequirePermissions('products.create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create retail product',
    description: 'Register a new retail product with unique SKU, optional barcode, and initial zero stock.',
  })
  @ApiResponse({
    status: 201,
    description: 'Product created successfully',
    type: ProductResponseDto,
  })
  async create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.create(dto, user);
  }

  @Patch(':id')
  @RequirePermissions('products.update')
  @ApiOperation({
    summary: 'Update product details',
    description: 'Update product specifications, category, brand, barcode, and min stock level.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product updated successfully',
    type: ProductResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.update(id, dto, user);
  }

  @Patch(':id/price')
  @RequirePermissions('products.manage_prices')
  @ApiOperation({
    summary: 'Authorize retail selling price change',
    description: 'Update the official retail selling price of a product with mandatory audit justification.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product price updated successfully',
    type: ProductResponseDto,
  })
  async updatePrice(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProductPriceDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.updatePrice(id, dto, user);
  }

  @Patch(':id/status')
  @RequirePermissions('products.manage_status')
  @ApiOperation({
    summary: 'Toggle product active status',
    description: 'Activate or deactivate a retail product.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product status updated successfully',
    type: ProductResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleProductStatusDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.toggleStatus(id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('products.update')
  @ApiOperation({
    summary: 'Delete product',
    description: 'Delete a product record only if no stock movements exist.',
  })
  @ApiResponse({
    status: 200,
    description: 'Product deleted successfully',
  })
  async delete(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.productsService.delete(id, user);
  }
}

