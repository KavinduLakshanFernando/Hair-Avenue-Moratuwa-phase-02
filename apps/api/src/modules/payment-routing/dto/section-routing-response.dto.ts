import { ApiProperty } from '@nestjs/swagger';

export class RoutingSectionInfoDto {
  @ApiProperty({ example: 'sec-gents-uuid' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class RoutingBankAccountItemDto {
  @ApiProperty({ example: 'ba-uuid-1' })
  id!: string;

  @ApiProperty({ example: 'Commercial Bank - Gents Main' })
  accountAlias!: string;

  @ApiProperty({ example: 'Commercial Bank of Ceylon' })
  bankName!: string;

  @ApiProperty({ example: 'Hair Avenue Pvt Ltd' })
  accountHolderName!: string;

  @ApiProperty({ example: '•••• •••• 9911' })
  accountNumberMasked!: string;

  @ApiProperty({ example: 'Colombo 03', nullable: true })
  branch!: string | null;

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class RoutingCardTerminalItemDto {
  @ApiProperty({ example: 'ct-uuid-1' })
  id!: string;

  @ApiProperty({ example: 'TERM-GENTS-01' })
  terminalCode!: string;

  @ApiProperty({ example: 'Gents POS Counter Terminal' })
  terminalName!: string;

  @ApiProperty({ example: 'Commercial Bank' })
  provider!: string;

  @ApiProperty({ example: 'Verifone V200t', nullable: true })
  model!: string | null;

  @ApiProperty({ example: 'TID-COMM-001', nullable: true })
  tid!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class SectionRoutingResponseDto {
  @ApiProperty({ type: RoutingSectionInfoDto })
  section!: RoutingSectionInfoDto;

  @ApiProperty({ type: [RoutingBankAccountItemDto] })
  bankAccounts!: RoutingBankAccountItemDto[];

  @ApiProperty({ type: [RoutingCardTerminalItemDto] })
  cardTerminals!: RoutingCardTerminalItemDto[];

  @ApiProperty({ type: RoutingBankAccountItemDto, nullable: true })
  defaultBankAccount!: RoutingBankAccountItemDto | null;

  @ApiProperty({ type: RoutingCardTerminalItemDto, nullable: true })
  defaultCardTerminal!: RoutingCardTerminalItemDto | null;
}
