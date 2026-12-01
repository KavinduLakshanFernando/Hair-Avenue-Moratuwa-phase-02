import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import {
  RoutingSectionInfoDto,
  RoutingBankAccountItemDto,
  RoutingCardTerminalItemDto,
} from './section-routing-response.dto';

export enum PaymentMethodQuery {
  BANK_TRANSFER = 'BANK_TRANSFER',
  CARD = 'CARD',
  ANY = 'ANY',
}

export class ResolvePaymentRoutingQueryDto {
  @ApiPropertyOptional({
    enum: PaymentMethodQuery,
    description: 'Specific payment method filter for routing resolution',
    default: PaymentMethodQuery.ANY,
  })
  @IsOptional()
  @IsEnum(PaymentMethodQuery)
  paymentMethod?: PaymentMethodQuery = PaymentMethodQuery.ANY;
}

export class ResolvedPaymentRoutingResponseDto {
  @ApiProperty({
    type: RoutingSectionInfoDto,
    description: 'The original salon sale/inventory section',
  })
  originalSection!: RoutingSectionInfoDto;

  @ApiProperty({
    type: RoutingSectionInfoDto,
    description: 'The effective payment routing destination section (parent section for Retail, or original for Gents/Ladies/Weddings)',
  })
  effectiveSection!: RoutingSectionInfoDto;

  @ApiProperty({
    description: 'True if payment was redirected via Retail parent section routing',
    example: true,
  })
  isRouted!: boolean;

  @ApiProperty({ type: [RoutingBankAccountItemDto] })
  bankAccounts!: RoutingBankAccountItemDto[];

  @ApiProperty({ type: [RoutingCardTerminalItemDto] })
  cardTerminals!: RoutingCardTerminalItemDto[];

  @ApiProperty({ type: RoutingBankAccountItemDto, nullable: true })
  defaultBankAccount!: RoutingBankAccountItemDto | null;

  @ApiProperty({ type: RoutingCardTerminalItemDto, nullable: true })
  defaultCardTerminal!: RoutingCardTerminalItemDto | null;
}
