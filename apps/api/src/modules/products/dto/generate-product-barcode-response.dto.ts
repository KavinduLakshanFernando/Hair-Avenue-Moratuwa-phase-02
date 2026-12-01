import { ApiProperty } from '@nestjs/swagger';
import { ProductResponseDto } from './product-response.dto';

export class GenerateProductBarcodeResponseDto {
  @ApiProperty({ type: ProductResponseDto })
  product!: ProductResponseDto;

  @ApiProperty({
    description: 'True when a new internal barcode was assigned; false when existing barcode was kept',
  })
  generated!: boolean;

  @ApiProperty({ example: '890000100011' })
  barcode!: string;
}