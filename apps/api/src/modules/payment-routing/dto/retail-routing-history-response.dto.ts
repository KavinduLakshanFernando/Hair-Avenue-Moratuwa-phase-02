import { ApiProperty } from '@nestjs/swagger';
import { RoutingSectionInfoDto } from './section-routing-response.dto';

export class RetailRoutingHistoryResponseDto {
  @ApiProperty({ example: 'hist-uuid-1' })
  id!: string;

  @ApiProperty({ type: RoutingSectionInfoDto, nullable: true })
  previousParentSection!: RoutingSectionInfoDto | null;

  @ApiProperty({ type: RoutingSectionInfoDto })
  newParentSection!: RoutingSectionInfoDto;

  @ApiProperty({ example: 'Initial setup', nullable: true })
  reason!: string | null;

  @ApiProperty({ example: 'admin-uuid', nullable: true })
  changedById!: string | null;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt!: string;
}
