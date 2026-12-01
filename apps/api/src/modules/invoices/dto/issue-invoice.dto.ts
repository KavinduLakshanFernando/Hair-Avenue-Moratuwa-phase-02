import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class IssueInvoiceDto {
  @ApiPropertyOptional({
    description: 'Unique client-supplied idempotency key to prevent accidental duplicate invoice issuance on network retries',
    example: 'idem-issue-inv-12345',
  })
  @IsString()
  @IsOptional()
  idempotencyKey?: string;

  @ApiPropertyOptional({
    description: 'Optional closing remarks or notes on invoice issuance',
    example: 'Services delivered and confirmed with client',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

