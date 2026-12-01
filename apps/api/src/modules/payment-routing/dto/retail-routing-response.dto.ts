import { ApiProperty } from '@nestjs/swagger';
import {
  RoutingSectionInfoDto,
  RoutingBankAccountItemDto,
  RoutingCardTerminalItemDto,
} from './section-routing-response.dto';

export class RetailRoutingResponseDto {
  @ApiProperty({ type: RoutingSectionInfoDto })
  retailSection!: RoutingSectionInfoDto;

  @ApiProperty({ type: RoutingSectionInfoDto, nullable: true })
  parentSection!: RoutingSectionInfoDto | null;

  @ApiProperty({ example: true })
  isConfigured!: boolean;

  @ApiProperty({
    type: [RoutingBankAccountItemDto],
    description: 'Bank accounts resolved from the active parent section',
  })
  resolvedBankAccounts!: RoutingBankAccountItemDto[];

  @ApiProperty({
    type: [RoutingCardTerminalItemDto],
    description: 'Card terminals resolved from the active parent section',
  })
  resolvedCardTerminals!: RoutingCardTerminalItemDto[];

  @ApiProperty({ type: RoutingBankAccountItemDto, nullable: true })
  defaultBankAccount!: RoutingBankAccountItemDto | null;

  @ApiProperty({ type: RoutingCardTerminalItemDto, nullable: true })
  defaultCardTerminal!: RoutingCardTerminalItemDto | null;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z', nullable: true })
  lastUpdatedAt!: string | null;
}
