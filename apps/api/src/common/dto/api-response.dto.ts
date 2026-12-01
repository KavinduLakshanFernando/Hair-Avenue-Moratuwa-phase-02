import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto<T> {
  @ApiProperty({ description: 'Indicates if the request was successful', example: true })
  success!: boolean;

  @ApiProperty({ description: 'Response payload' })
  data!: T;

  @ApiProperty({ description: 'ISO timestamp of the response', example: '2026-11-05T12:00:00.000Z' })
  timestamp!: string;
}

export class ApiErrorDto {
  @ApiProperty({ description: 'Indicates failure', example: false })
  success!: boolean;

  @ApiProperty({ description: 'HTTP status code', example: 400 })
  statusCode!: number;

  @ApiProperty({ description: 'Safe machine-readable or user message', example: 'Validation failed' })
  message!: string | string[];

  @ApiProperty({ description: 'Error category', example: 'Bad Request' })
  error!: string;

  @ApiProperty({ description: 'Request timestamp', example: '2026-11-05T12:00:00.000Z' })
  timestamp!: string;

  @ApiProperty({ description: 'Request path', example: '/api/v1/health' })
  path!: string;

  @ApiProperty({ description: 'Unique request correlation ID', example: 'req-12345' })
  requestId?: string;
}

