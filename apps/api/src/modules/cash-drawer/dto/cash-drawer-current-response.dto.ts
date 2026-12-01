import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerConfigResponseDto } from './cash-drawer-config-response.dto';
import { CashDrawerSessionResponseDto } from './cash-drawer-session-response.dto';

export class CashDrawerCurrentResponseDto {
  @ApiProperty({ description: 'True if there is an active OPEN cash drawer session in the salon', example: true })
  hasActiveSession!: boolean;

  @ApiPropertyOptional({
    type: CashDrawerSessionResponseDto,
    nullable: true,
    description: 'Active session details and real-time balance breakdown, or null if closed',
  })
  session?: CashDrawerSessionResponseDto | null;

  @ApiPropertyOptional({ type: CashDrawerConfigResponseDto })
  policy?: CashDrawerConfigResponseDto;
}
