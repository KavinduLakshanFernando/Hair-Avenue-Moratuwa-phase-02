import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Post,
  Query,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CustomerDisplayService } from './customer-display.service';
import {
  CustomerDisplayRegisterDto,
  GeneratePairingCodeDto,
  IdentifyCustomerDto,
  PairDeviceDto,
} from './dto/customer-display.dto';
import { Public } from '@/common/decorators/public.decorator';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Customer Display')
@Controller('customer-display')
export class CustomerDisplayController {
  constructor(private readonly displayService: CustomerDisplayService) {}

  @Post('pair-code')
  @ApiBearerAuth()
  @RequirePermissions('pos.access')
  @ApiOperation({ summary: 'Generate pairing code for customer display device' })
  generatePairingCode(
    @Body() dto: GeneratePairingCodeDto,
    @CurrentUser() user: CurrentUserDto,
  ) {
    return this.displayService.generatePairingCode(dto, user.id);
  }

  @Public()
  @Throttle({ default: { limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 10), ttl: 60000 } })
  @Post('pair')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pair customer display using 6-digit code' })
  pairDevice(@Body() dto: PairDeviceDto) {
    return this.displayService.pairDevice(dto);
  }

  @Get('counter/:counterId/status')
  @ApiBearerAuth()
  @RequirePermissions('pos.access')
  @ApiOperation({ summary: 'Counter device pairing status' })
  getCounterStatus(
    @Param('counterId') counterId: string,
    @Query('branchId') branchId?: string,
  ) {
    return this.displayService.getCounterStatus(counterId, branchId || 'MAIN');
  }

  @Get('counter/:counterId/events/stream')
  @ApiBearerAuth()
  @RequirePermissions('pos.access')
  @ApiOperation({ summary: 'SSE stream for customer identification events' })
  async streamCounterEvents(
    @Param('counterId') counterId: string,
    @Query('branchId') branchId: string | undefined,
    @Res() res: Response,
  ) {
    const resolvedBranch = branchId || 'MAIN';

    // Load pending events before flushing SSE headers so DB errors return a normal JSON 500.
    let pending: Awaited<ReturnType<CustomerDisplayService['getPendingEvents']>>;
    try {
      pending = await this.displayService.getPendingEvents(counterId, resolvedBranch);
    } catch {
      throw new InternalServerErrorException(
        'Customer display event store unavailable. Apply database migrations and restart the API.',
      );
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (eventName: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    let keepAlive: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;

    const cleanup = () => {
      if (keepAlive) clearInterval(keepAlive);
      unsubscribe?.();
    };

    try {
      for (const row of pending) {
        writeEvent('customer', {
          id: row.id,
          eventType: row.eventType,
          customer: row.payload,
        });
        await this.displayService.markEventDelivered(row.id);
      }

      writeEvent('ready', { counterId, branchId: resolvedBranch });

      unsubscribe = this.displayService.subscribeToCounter(
        resolvedBranch,
        counterId,
        async (payload) => {
          writeEvent('customer', payload);
          await this.displayService.markEventDelivered(payload.id);
        },
      );

      keepAlive = setInterval(() => {
        if (!res.writableEnded) res.write(': keepalive\n\n');
      }, 25_000);

      res.on('close', cleanup);
    } catch {
      cleanup();
      if (!res.writableEnded) {
        writeEvent('error', { message: 'Stream interrupted' });
        res.end();
      }
    }
  }

  @Public()
  @Throttle({ default: { limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 60), ttl: 60000 } })
  @Post('device/validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate stored customer display device credentials' })
  validateDeviceCredentials(
    @Headers('x-device-id') deviceId?: string,
    @Headers('x-device-token') deviceToken?: string,
  ) {
    if (!deviceId || !deviceToken) {
      throw new UnauthorizedException('Missing device credentials');
    }
    return this.displayService.validateDevice(deviceId, deviceToken).then((device) => ({
      valid: true,
      deviceId: device.id,
      counterId: device.counterId,
      counterName: device.counterName,
      branchId: device.branchId,
    }));
  }

  @Public()
  @Throttle({ default: { limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 30), ttl: 60000 } })
  @Post('identify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Identify customer by phone from customer display' })
  identifyCustomer(
    @Body() dto: IdentifyCustomerDto,
    @Headers('x-device-id') deviceId?: string,
    @Headers('x-device-token') deviceToken?: string,
  ) {
    if (!deviceId || !deviceToken) {
      throw new UnauthorizedException('Missing device credentials');
    }
    return this.displayService.validateDevice(deviceId, deviceToken).then((device) =>
      this.displayService.identifyCustomer(device.id, dto),
    );
  }

  @Public()
  @Throttle({ default: { limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 20), ttl: 60000 } })
  @Post('register')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register new customer from customer display' })
  registerCustomer(
    @Body() dto: CustomerDisplayRegisterDto,
    @Headers('x-device-id') deviceId?: string,
    @Headers('x-device-token') deviceToken?: string,
  ) {
    if (!deviceId || !deviceToken) {
      throw new UnauthorizedException('Missing device credentials');
    }
    return this.displayService.validateDevice(deviceId, deviceToken).then((device) =>
      this.displayService.registerCustomer(device.id, dto),
    );
  }
}