import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductCategoryBriefDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'Hair Shampoos' })
  name!: string;

  @ApiPropertyOptional({ example: 1 })
  categoryCode?: number | null;
}

export class RetailBrandBriefDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: "L'Oréal" })
  name!: string;

  @ApiPropertyOptional({ example: 1 })
  brandCode?: number | null;
}

export class ProductResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the product',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiProperty({
    description: 'Unique SKU code',
    example: 'SHAM-001',
  })
  sku!: string;

  @ApiPropertyOptional({
    description: 'Retail barcode',
    type: String,
    nullable: true,
    example: '8901234567890',
  })
  barcode?: string | null;

  @ApiProperty({
    description: 'Product display name',
    example: "L'Oréal Expert Absolut Repair Shampoo 250ml",
  })
  name!: string;

  @ApiProperty({
    description: 'Assigned category details',
    type: ProductCategoryBriefDto,
  })
  category!: ProductCategoryBriefDto;

  @ApiPropertyOptional({
    description: 'Brand or manufacturer',
    type: String,
    nullable: true,
    example: "L'Oréal Professionnel",
  })
  brand?: string | null;

  @ApiPropertyOptional({
    description: 'Assigned retail brand details',
    type: RetailBrandBriefDto,
  })
  retailBrand?: RetailBrandBriefDto | null;

  @ApiPropertyOptional({ description: 'Retail brand master id' })
  brandId?: string | null;

  @ApiPropertyOptional({ description: 'Global retail product code segment' })
  retailProductCode?: number | null;

  @ApiPropertyOptional({
    description: 'Auto-generated structured barcode pattern (CATEGORY-BRAND-PRODUCT)',
    example: '0001-0001-0001',
  })
  structuredBarcode?: string | null;

  @ApiPropertyOptional({
    description: 'Count of minted serialized physical units in stock',
    example: 100,
  })
  serializedUnitCount?: number;

  @ApiPropertyOptional({
    description: 'Count of verified serialized physical units',
    example: 20,
  })
  verifiedUnitCount?: number;

  @ApiPropertyOptional({
    description: 'Units in VERIFIED_AVAILABLE (POS sellable)',
    example: 15,
  })
  availableUnitCount?: number;

  @ApiPropertyOptional({
    description: 'Units sold via retail POS',
    example: 5,
  })
  soldUnitCount?: number;

  @ApiPropertyOptional({ description: 'Variant label' })
  variantName?: string | null;

  @ApiPropertyOptional({
    description: 'Description',
    type: String,
    nullable: true,
  })
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Unit of measure',
    type: String,
    nullable: true,
    example: 'BOTTLE',
  })
  unitOfMeasure?: string | null;

  @ApiProperty({
    description: 'Retail selling price in LKR',
    example: 4500.0,
  })
  sellingPrice!: number;

  @ApiPropertyOptional({
    description: 'Unit cost price in LKR',
    type: Number,
    nullable: true,
    example: 3200.0,
  })
  costPrice?: number | null;

  @ApiProperty({
    description: 'Minimum stock reorder alert threshold',
    example: 5,
  })
  minStockLevel!: number;

  @ApiProperty({
    description: 'Current physical inventory quantity',
    example: 25,
  })
  currentStock!: number;

  @ApiPropertyOptional({ description: 'Stock allocated to Retail', example: 50 })
  retailStock?: number;

  @ApiPropertyOptional({ description: 'Stock allocated to Day to Day', example: 20 })
  dayToDayStock?: number;

  @ApiPropertyOptional({ description: 'Stock allocated to Color Lab', example: 30 })
  colorLabStock?: number;

  @ApiProperty({
    description: 'Whether current stock is at or below the minimum reorder threshold',
    example: false,
  })
  isLowStock!: boolean;

  @ApiProperty({
    description: 'Whether current stock is zero',
    example: false,
  })
  isOutOfStock!: boolean;

  @ApiProperty({
    description: 'Active status',
    example: true,
  })
  isActive!: boolean;

  @ApiProperty({
    description: 'Product usage classification',
    enum: ['RETAIL', 'SALON_USE'],
    example: 'RETAIL',
  })
  productType!: 'RETAIL' | 'SALON_USE';

  @ApiProperty({
    enum: ['LEGACY_QTY', 'SERIALIZED'],
    description: 'D-029 serialization mode for this SKU',
    example: 'LEGACY_QTY',
  })
  serializationMode!: 'LEGACY_QTY' | 'SERIALIZED';

  @ApiPropertyOptional({ type: String, nullable: true })
  colorCode?: string | null;

  @ApiProperty({ example: false })
  isColorShade!: boolean;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-11-09T08:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2026-11-09T08:00:00.000Z',
  })
  updatedAt!: string;
}

export class PaginatedProductsResponseDto {
  @ApiProperty({
    type: [ProductResponseDto],
    description: 'List of products for the requested page',
  })
  items!: ProductResponseDto[];

  @ApiProperty({ example: 42, description: 'Total number of items matching filters' })
  total!: number;

  @ApiProperty({ example: 1, description: 'Current page number' })
  page!: number;

  @ApiProperty({ example: 20, description: 'Items per page limit' })
  limit!: number;

  @ApiProperty({ example: 3, description: 'Total number of pages' })
  totalPages!: number;
}
