import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  CustomerDisplayEventStatus,
  CustomerDisplayEventType,
  Customer,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { CustomersService } from '@/modules/customers/customers.service';
import { CustomerLookupItemDto } from '@/modules/customers/dto';
import { normalizePhoneNumber } from '@/modules/customers/utils/phone-normalizer';
import {
  CustomerDisplayRegisterDto,
  GeneratePairingCodeDto,
  IdentifyCustomerDto,
  PairDeviceDto,
} from './dto/customer-display.dto';
import { CustomerDisplaySseHub } from './customer-display-sse.hub';

const PAIRING_TTL_SEC = 300;
const EVENT_TTL_SEC = 120;
export interface IdentifyCustomerResponse {
  outcome: 'found' | 'not_found';
  message: string;
}

export interface RegisterCustomerResponse {
  outcome: 'registered';
  message: string;
}

@Injectable()
export class CustomerDisplayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customersService: CustomersService,
    private readonly sseHub: CustomerDisplaySseHub,
  ) {}

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async generatePairingCode(dto: GeneratePairingCodeDto, operatorId: string) {
    const branchId = dto.branchId || 'MAIN';
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + PAIRING_TTL_SEC * 1000);

    await this.prisma.customerDisplayPairingCode.create({
      data: {
        code,
        counterId: dto.counterId,
        counterName: dto.counterName,
        branchId,
        operatorId,
        expiresAt,
      },
    });

    return {
      pairingCode: code,
      expiresInSeconds: PAIRING_TTL_SEC,
      counterId: dto.counterId,
      counterName: dto.counterName,
      branchId,
    };
  }

  async pairDevice(dto: PairDeviceDto) {
    const now = new Date();
    const session = await this.prisma.customerDisplayPairingCode.findUnique({
      where: { code: dto.pairingCode },
    });

    if (!session || session.usedAt || session.expiresAt < now) {
      throw new BadRequestException('Invalid or expired pairing code.');
    }

    const deviceToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(deviceToken);

    await this.prisma.$transaction(async (tx) => {
      await tx.customerDisplayPairingCode.update({
        where: { id: session.id },
        data: { usedAt: now },
      });

      await tx.customerDisplayDevice.upsert({
        where: { counterId: session.counterId },
        create: {
          counterId: session.counterId,
          counterName: session.counterName,
          branchId: session.branchId,
          deviceTokenHash: tokenHash,
          deviceLabel: dto.deviceLabel,
        },
        update: {
          counterName: session.counterName,
          branchId: session.branchId,
          deviceTokenHash: tokenHash,
          deviceLabel: dto.deviceLabel,
          isActive: true,
          lastSeenAt: now,
        },
      });
    });

    const device = await this.prisma.customerDisplayDevice.findUniqueOrThrow({
      where: { counterId: session.counterId },
    });

    return {
      deviceId: device.id,
      deviceToken,
      counterId: device.counterId,
      counterName: device.counterName,
      branchId: device.branchId,
    };
  }

  private async assertDevice(deviceId: string, deviceToken: string, touchLastSeen: boolean) {
    const device = await this.prisma.customerDisplayDevice.findUnique({
      where: { id: deviceId },
    });
    if (!device || !device.isActive || device.deviceTokenHash !== this.hashToken(deviceToken)) {
      throw new UnauthorizedException('Customer display device unauthorized');
    }
    if (touchLastSeen) {
      await this.prisma.customerDisplayDevice.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });
    }
    return device;
  }

  async validateDevice(deviceId: string, deviceToken: string) {
    return this.assertDevice(deviceId, deviceToken, true);
  }

  async getCounterStatus(counterId: string, branchId = 'MAIN') {
    const device = await this.prisma.customerDisplayDevice.findFirst({
      where: { counterId, branchId, isActive: true },
    });
    return {
      isPaired: Boolean(device),
      device: device
        ? {
            deviceId: device.id,
            counterId: device.counterId,
            counterName: device.counterName,
            branchId: device.branchId,
          }
        : undefined,
    };
  }

  async identifyCustomer(
    deviceId: string,
    dto: IdentifyCustomerDto,
  ): Promise<IdentifyCustomerResponse> {
    const device = await this.prisma.customerDisplayDevice.findUniqueOrThrow({
      where: { id: deviceId },
    });

    const requestId = dto.requestId || `id_${crypto.randomUUID()}`;
    const existingEvent = await this.prisma.customerDisplayCounterEvent.findUnique({
      where: { eventId: requestId },
    });
    if (existingEvent) {
      return existingEvent.eventType === CustomerDisplayEventType.CUSTOMER_IDENTIFIED
        ? { outcome: 'found', message: 'Thank you! Please continue.' }
        : { outcome: 'found', message: 'Thank you! Please continue.' };
    }

    const norm = normalizePhoneNumber(dto.phoneNumber);
    if (!norm.isValid || !norm.normalized) {
      throw new BadRequestException(norm.errorMessage || 'Invalid phone number');
    }

    const customer = await this.prisma.customer.findFirst({
      where: { normalizedMobileNumber: norm.normalized, isActive: true },
    });

    if (!customer) {
      return {
        outcome: 'not_found',
        message: 'We could not find your number. Please register below.',
      };
    }

    await this.publishCustomerEvent(
      device,
      requestId,
      CustomerDisplayEventType.CUSTOMER_IDENTIFIED,
      customer,
    );

    return {
      outcome: 'found',
      message: 'Thank you! Your visit is being prepared.',
    };
  }

  async registerCustomer(
    deviceId: string,
    dto: CustomerDisplayRegisterDto,
  ): Promise<RegisterCustomerResponse> {
    const device = await this.prisma.customerDisplayDevice.findUniqueOrThrow({
      where: { id: deviceId },
    });

    const requestId = dto.requestId || `reg_${crypto.randomUUID()}`;
    const existingEvent = await this.prisma.customerDisplayCounterEvent.findUnique({
      where: { eventId: requestId },
    });
    if (existingEvent) {
      return { outcome: 'registered', message: 'Registration successful. Thank you!' };
    }

    const norm = normalizePhoneNumber(dto.phoneNumber);
    if (!norm.isValid || !norm.normalized) {
      throw new BadRequestException(norm.errorMessage || 'Invalid phone number');
    }

    const birth = new Date(dto.birthDate);
    if (Number.isNaN(birth.getTime())) {
      throw new BadRequestException('Invalid date of birth.');
    }
    const now = new Date();
    if (birth > now) {
      throw new BadRequestException('Date of birth cannot be in the future.');
    }

    let created;
    try {
      created = await this.customersService.create(
        {
          fullName: dto.fullName.trim(),
          mobileNumber: dto.phoneNumber.trim(),
          birthDate: dto.birthDate,
        },
        undefined,
      );
    } catch (err) {
      if (err instanceof ConflictException) {
        throw new ConflictException('This mobile number is already registered.');
      }
      throw err;
    }

    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { id: created.id },
    });

    await this.publishCustomerEvent(
      device,
      requestId,
      CustomerDisplayEventType.CUSTOMER_REGISTERED,
      customer,
    );

    return {
      outcome: 'registered',
      message: 'Registration successful. Thank you!',
    };
  }

  private async publishCustomerEvent(
    device: { id: string; counterId: string; branchId: string },
    eventId: string,
    eventType: CustomerDisplayEventType,
    customer: Customer,
  ) {
    const payload = this.toLookupPayload(customer);
    const expiresAt = new Date(Date.now() + EVENT_TTL_SEC * 1000);

    const row = await this.prisma.customerDisplayCounterEvent.create({
      data: {
        eventId,
        deviceId: device.id,
        counterId: device.counterId,
        branchId: device.branchId,
        eventType,
        customerId: customer.id,
        payload: payload as unknown as object,
        expiresAt,
      },
    });

    this.sseHub.push(device.branchId, device.counterId, {
      id: row.id,
      eventType: eventType as 'CUSTOMER_IDENTIFIED' | 'CUSTOMER_REGISTERED',
      customer: payload as unknown as Record<string, unknown>,
    });
  }

  private toLookupPayload(customer: Customer): CustomerLookupItemDto {
    return {
      id: customer.id,
      customerCode: customer.customerCode,
      fullName: customer.fullName,
      mobileNumber: customer.mobileNumber,
      normalizedMobileNumber: customer.normalizedMobileNumber,
      gender: customer.gender,
      email: customer.email,
      notes: customer.notes,
      isActive: customer.isActive,
      hasSharedPhone: false,
    };
  }

  async expireStaleEvents() {
    await this.prisma.customerDisplayCounterEvent.updateMany({
      where: {
        status: CustomerDisplayEventStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: { status: CustomerDisplayEventStatus.EXPIRED },
    });
  }

  async getPendingEvents(counterId: string, branchId = 'MAIN') {
    await this.expireStaleEvents();
    return this.prisma.customerDisplayCounterEvent.findMany({
      where: {
        counterId,
        branchId,
        status: CustomerDisplayEventStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
  }

  async markEventDelivered(id: string) {
    await this.prisma.customerDisplayCounterEvent.updateMany({
      where: { id, status: CustomerDisplayEventStatus.PENDING },
      data: {
        status: CustomerDisplayEventStatus.DELIVERED,
        deliveredAt: new Date(),
      },
    });
  }

  subscribeToCounter(
    branchId: string,
    counterId: string,
    onPayload: (payload: {
      id: string;
      eventType: string;
      customer: CustomerLookupItemDto;
    }) => void,
  ): () => void {
    return this.sseHub.subscribe(branchId, counterId, (payload) => {
      onPayload({
        id: payload.id,
        eventType: payload.eventType,
        customer: payload.customer as unknown as CustomerLookupItemDto,
      });
    });
  }
}