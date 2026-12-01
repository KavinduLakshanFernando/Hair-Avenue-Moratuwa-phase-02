import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentChangeType, AppointmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  RescheduleAppointmentDto,
  CancelAppointmentDto,
  ChangeAppointmentStatusDto,
  AppointmentFilterDto,
  AppointmentCalendarQueryDto,
  AppointmentResponseDto,
  PaginatedAppointmentsResponseDto,
  AppointmentHistoryResponseDto,
} from './dto';

// Half-open interval active scheduling statuses that reserve hairdresser time
const ACTIVE_RESERVING_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.BOOKED,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_SERVICE,
];

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Concurrency-safe atomic appointment number generation using PostgreSQL sequence.
   */
  async generateAppointmentNumber(tx?: Prisma.TransactionClient): Promise<string> {
    const client = tx || this.prisma;
    try {
      const [res] = await client.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('appointment_number_seq') as nextval`;
      if (res && res.nextval !== undefined) {
        return `APT-${String(res.nextval).padStart(5, '0')}`;
      }
    } catch {
      this.logger.warn('PostgreSQL sequence appointment_number_seq not available; falling back to table count.');
    }

    const count = await client.appointment.count();
    return `APT-${String(count + 1).padStart(5, '0')}`;
  }

  /**
   * Create a new appointment with sequenced service lines, section validation,
   * eligible hairdresser assignments, and concurrency-safe advisory-locked conflict detection.
   */
  async create(dto: CreateAppointmentDto, actorId: string): Promise<AppointmentResponseDto> {
    if (!dto.services || dto.services.length === 0) {
      throw new BadRequestException('At least one salon service line must be selected');
    }

    // 1. Verify customer exists and is active
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });
    if (!customer) {
      throw new NotFoundException(`Customer with ID ${dto.customerId} not found`);
    }
    if (!customer.isActive) {
      throw new BadRequestException(`Customer ${customer.fullName} is inactive and cannot be scheduled`);
    }

    // 2. Verify section exists, is active, and is not RETAIL
    const section = await this.prisma.section.findUnique({
      where: { id: dto.sectionId },
    });
    if (!section) {
      throw new NotFoundException(`Section with ID ${dto.sectionId} not found`);
    }
    if (!section.isActive) {
      throw new BadRequestException(`Section ${section.name} is currently inactive`);
    }
    if (section.code === 'RETAIL') {
      throw new BadRequestException('Retail section products cannot be scheduled as salon service appointments');
    }

    // 3. Verify all services exist, are active, and belong to this section
    const serviceIds = dto.services.map((s) => s.serviceId);
    const servicesInDb = await this.prisma.service.findMany({
      where: { id: { in: serviceIds } },
    });
    const serviceMap = new Map(servicesInDb.map((s) => [s.id, s]));

    for (const line of dto.services) {
      const srv = serviceMap.get(line.serviceId);
      if (!srv) {
        throw new NotFoundException(`Service with ID ${line.serviceId} not found`);
      }
      if (!srv.isActive) {
        throw new BadRequestException(`Service "${srv.name}" is inactive`);
      }
      if (srv.sectionId !== dto.sectionId) {
        throw new BadRequestException(
          `Service "${srv.name}" does not belong to the selected ${section.name} section`,
        );
      }
    }

    // 4. Verify all performing employees exist, are active, and can perform services (no section gate)
    const performerIds = dto.services.map((s) => s.performerId);
    const performersInDb = await this.prisma.employee.findMany({
      where: { id: { in: performerIds } },
      include: {
        designation: true,
      },
    });
    const performerMap = new Map(performersInDb.map((p) => [p.id, p]));

    for (const line of dto.services) {
      const emp = performerMap.get(line.performerId);
      if (!emp) {
        throw new NotFoundException(`Employee with ID ${line.performerId} not found`);
      }
      if (!emp.isActive) {
        throw new BadRequestException(`Employee "${emp.fullName}" is currently inactive`);
      }
      if (!emp.designation?.isActive || !emp.designation.canPerformServices) {
        throw new BadRequestException(
          `Employee "${emp.fullName}" (${emp.designation?.name || 'Staff'}) is not authorized to perform salon services`,
        );
      }
    }

    // 5. Calculate sequential service line intervals and total appointment duration
    const appointmentStart = new Date(dto.startTime);
    if (isNaN(appointmentStart.getTime())) {
      throw new BadRequestException('Invalid start time format');
    }
    if (appointmentStart.getTime() < Date.now()) {
      throw new BadRequestException(
        'Appointment start time cannot be in the past. Choose a current or future date and time.',
      );
    }

    let currentCursor = new Date(appointmentStart.getTime());
    let totalDurationMinutes = 0;

    const sequencedLines: {
      serviceId: string;
      performerId: string;
      price: Prisma.Decimal;
      durationMinutes: number;
      startTime: Date;
      endTime: Date;
      sequenceOrder: number;
      notes?: string | null;
    }[] = [];

    for (let i = 0; i < dto.services.length; i++) {
      const line = dto.services[i];
      const srv = serviceMap.get(line.serviceId)!;

      const duration = line.durationMinutes ?? srv.durationMinutes;
      if (!duration || duration <= 0) {
        throw new BadRequestException(
          `Service "${srv.name}" does not have a default duration. An explicit duration in minutes must be specified.`,
        );
      }

      const lineStart = new Date(currentCursor.getTime());
      const lineEnd = new Date(lineStart.getTime() + duration * 60 * 1000);
      currentCursor = lineEnd;
      totalDurationMinutes += duration;

      sequencedLines.push({
        serviceId: line.serviceId,
        performerId: line.performerId,
        price: srv.price,
        durationMinutes: duration,
        startTime: lineStart,
        endTime: lineEnd,
        sequenceOrder: i + 1,
        notes: line.notes || null,
      });
    }

    const appointmentEnd = currentCursor;

    // 6. Execute atomic transaction with PostgreSQL advisory locking to eliminate concurrency races
    const appointment = await this.prisma.$transaction(async (tx) => {
      // Sort performer IDs deterministically to prevent database lock deadlocks
      const sortedPerformerIds = [...new Set(performerIds)].sort();
      for (const pid of sortedPerformerIds) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('employee:' || ${pid}::text));`;
      }

      // Check conflict for each service line [lineStart, lineEnd)
      for (const line of sequencedLines) {
        const conflict = await tx.appointmentService.findFirst({
          where: {
            performerId: line.performerId,
            appointment: {
              status: { in: ACTIVE_RESERVING_STATUSES },
            },
            // Half-open interval collision: start < newEnd AND end > newStart
            startTime: { lt: line.endTime },
            endTime: { gt: line.startTime },
          },
          include: {
            appointment: true,
            performer: true,
          },
        });

        if (conflict) {
          const emp = performerMap.get(line.performerId);
          const startStr = conflict.startTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });
          const endStr = conflict.endTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });
          throw new ConflictException(
            `Staff member "${emp?.fullName || 'Performer'}" is already scheduled for appointment ${conflict.appointment.appointmentNumber} (${startStr} - ${endStr}).`,
          );
        }
      }

      // Allocate unique atomic appointment number
      const appointmentNumber = await this.generateAppointmentNumber(tx);

      // Create appointment
      const created = await tx.appointment.create({
        data: {
          appointmentNumber,
          customerId: dto.customerId,
          sectionId: dto.sectionId,
          appointmentDate: new Date(dto.appointmentDate),
          startTime: appointmentStart,
          endTime: appointmentEnd,
          totalDurationMinutes,
          status: AppointmentStatus.BOOKED,
          notes: dto.notes || null,
          createdById: actorId,
          services: {
            create: sequencedLines.map((line) => ({
              serviceId: line.serviceId,
              performerId: line.performerId,
              price: line.price,
              durationMinutes: line.durationMinutes,
              startTime: line.startTime,
              endTime: line.endTime,
              sequenceOrder: line.sequenceOrder,
              notes: line.notes,
            })),
          },
          history: {
            create: {
              changeType: AppointmentChangeType.CREATED,
              actionSummary: `Appointment scheduled with ${sequencedLines.length} service line(s)`,
              changedById: actorId,
            },
          },
        },
        include: {
          customer: true,
          section: true,
          services: {
            include: {
              service: true,
              performer: true,
            },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });

      return created;
    });

    // 7. Log immutable audit event
    await this.auditService.logEvent({
      action: 'APPOINTMENT_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: appointment.id,
      targetType: 'APPOINTMENT',
      details: {
        appointmentNumber: appointment.appointmentNumber,
        customerName: appointment.customer.fullName,
        sectionCode: appointment.section.code,
        startTime: appointment.startTime.toISOString(),
        totalDurationMinutes: appointment.totalDurationMinutes,
      },
    });

    return this.mapToResponse(appointment);
  }

  /**
   * Reschedule an existing appointment to a new start time, recalculating intervals
   * and ensuring concurrency-safe conflict avoidance for all performers.
   */
  async reschedule(
    id: string,
    dto: RescheduleAppointmentDto,
    actorId: string,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
        customer: true,
        section: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    if (
      appointment.status !== AppointmentStatus.BOOKED &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        `Cannot reschedule appointment in status '${appointment.status}'. Only BOOKED or CONFIRMED appointments can be rescheduled.`,
      );
    }

    const newStart = new Date(dto.newStartTime);
    if (isNaN(newStart.getTime())) {
      throw new BadRequestException('Invalid new start time format');
    }
    if (newStart.getTime() < Date.now()) {
      throw new BadRequestException(
        'Rescheduled start time cannot be in the past. Choose a current or future date and time.',
      );
    }

    const timeShiftMs = newStart.getTime() - appointment.startTime.getTime();
    const newEnd = new Date(appointment.endTime.getTime() + timeShiftMs);
    const newDate = dto.newAppointmentDate
      ? new Date(dto.newAppointmentDate)
      : new Date(newStart.toISOString().slice(0, 10));

    // Shift all service lines by the same delta
    const shiftedServices = appointment.services.map((s) => ({
      id: s.id,
      performerId: s.performerId,
      performerName: s.performer.displayName || s.performer.nameWithInitials || s.performer.fullName,
      newStartTime: new Date(s.startTime.getTime() + timeShiftMs),
      newEndTime: new Date(s.endTime.getTime() + timeShiftMs),
    }));

    const updated = await this.prisma.$transaction(async (tx) => {
      // Advisory lock performers
      const performerIds = [...new Set(shiftedServices.map((s) => s.performerId))].sort();
      for (const pid of performerIds) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('employee:' || ${pid}::text));`;
      }

      // Check conflict for each shifted service line, excluding this appointment
      for (const line of shiftedServices) {
        const conflict = await tx.appointmentService.findFirst({
          where: {
            performerId: line.performerId,
            appointmentId: { not: id },
            appointment: {
              status: { in: ACTIVE_RESERVING_STATUSES },
            },
            startTime: { lt: line.newEndTime },
            endTime: { gt: line.newStartTime },
          },
          include: {
            appointment: true,
          },
        });

        if (conflict) {
          const startStr = conflict.startTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });
          const endStr = conflict.endTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });
          throw new ConflictException(
            `Staff member "${line.performerName}" is already scheduled for appointment ${conflict.appointment.appointmentNumber} (${startStr} - ${endStr}) at the requested time.`,
          );
        }
      }

      // Update service line start and end times
      for (const line of shiftedServices) {
        await tx.appointmentService.update({
          where: { id: line.id },
          data: {
            startTime: line.newStartTime,
            endTime: line.newEndTime,
          },
        });
      }

      // Update appointment
      const result = await tx.appointment.update({
        where: { id },
        data: {
          appointmentDate: newDate,
          startTime: newStart,
          endTime: newEnd,
          updatedById: actorId,
          history: {
            create: {
              changeType: AppointmentChangeType.RESCHEDULED,
              actionSummary: `Appointment rescheduled from ${appointment.startTime.toISOString()} to ${newStart.toISOString()}`,
              diff: {
                startTime: { from: appointment.startTime, to: newStart },
                endTime: { from: appointment.endTime, to: newEnd },
                appointmentDate: { from: appointment.appointmentDate, to: newDate },
              } as unknown as Prisma.InputJsonValue,
              reason: dto.reason || null,
              changedById: actorId,
            },
          },
        },
        include: {
          customer: true,
          section: true,
          services: {
            include: { service: true, performer: true },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });

      return result;
    });

    // Audit log
    await this.auditService.logEvent({
      action: 'APPOINTMENT_RESCHEDULED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'APPOINTMENT',
      details: {
        appointmentNumber: appointment.appointmentNumber,
        oldStartTime: appointment.startTime.toISOString(),
        newStartTime: newStart.toISOString(),
        reason: dto.reason,
      },
    });

    return this.mapToResponse(updated);
  }

  /**
   * Cancel an appointment with a mandatory documented justification reason.
   */
  async cancel(id: string, dto: CancelAppointmentDto, actorId: string): Promise<AppointmentResponseDto> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        customer: true,
        section: true,
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    if (
      appointment.status === AppointmentStatus.CANCELLED ||
      appointment.status === AppointmentStatus.COMPLETED ||
      appointment.status === AppointmentStatus.NO_SHOW
    ) {
      throw new BadRequestException(
        `Cannot cancel appointment currently in terminal status '${appointment.status}'`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      return tx.appointment.update({
        where: { id },
        data: {
          status: AppointmentStatus.CANCELLED,
          cancellationReason: dto.reason,
          updatedById: actorId,
          history: {
            create: {
              changeType: AppointmentChangeType.CANCELLED,
              actionSummary: `Appointment cancelled: ${dto.reason}`,
              diff: {
                status: { from: appointment.status, to: AppointmentStatus.CANCELLED },
                cancellationReason: { from: null, to: dto.reason },
              } as unknown as Prisma.InputJsonValue,
              reason: dto.reason,
              changedById: actorId,
            },
          },
        },
        include: {
          customer: true,
          section: true,
          services: {
            include: { service: true, performer: true },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'APPOINTMENT_CANCELLED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'APPOINTMENT',
      details: {
        appointmentNumber: appointment.appointmentNumber,
        previousStatus: appointment.status,
        reason: dto.reason,
      },
    });

    return this.mapToResponse(updated);
  }

  /**
   * Transition appointment lifecycle status according to the approved state machine.
   */
  async changeStatus(
    id: string,
    dto: ChangeAppointmentStatusDto,
    actorId: string,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        customer: true,
        section: true,
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    if (appointment.status === dto.status) {
      return this.mapToResponse(appointment);
    }

    // Approved State Transition Matrix
    const validTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
      [AppointmentStatus.BOOKED]: [
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.CHECKED_IN,
        AppointmentStatus.CANCELLED,
        AppointmentStatus.NO_SHOW,
      ],
      [AppointmentStatus.CONFIRMED]: [
        AppointmentStatus.CHECKED_IN,
        AppointmentStatus.CANCELLED,
        AppointmentStatus.NO_SHOW,
      ],
      [AppointmentStatus.CHECKED_IN]: [
        AppointmentStatus.IN_SERVICE,
        AppointmentStatus.CANCELLED,
      ],
      [AppointmentStatus.IN_SERVICE]: [
        AppointmentStatus.COMPLETED,
        AppointmentStatus.CANCELLED,
      ],
      [AppointmentStatus.COMPLETED]: [],
      [AppointmentStatus.CANCELLED]: [],
      [AppointmentStatus.NO_SHOW]: [],
    };

    const allowed = validTransitions[appointment.status] || [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Invalid status transition from '${appointment.status}' to '${dto.status}'. Allowed transitions: ${allowed.join(', ') || 'None (Terminal state)'}`,
      );
    }

    if (dto.status === AppointmentStatus.CANCELLED && !dto.reason?.trim()) {
      throw new BadRequestException('A cancellation reason is required when transitioning to CANCELLED status');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      return tx.appointment.update({
        where: { id },
        data: {
          status: dto.status,
          cancellationReason: dto.status === AppointmentStatus.CANCELLED ? dto.reason : appointment.cancellationReason,
          updatedById: actorId,
          history: {
            create: {
              changeType: AppointmentChangeType.STATUS_CHANGED,
              actionSummary: `Status changed from ${appointment.status} to ${dto.status}`,
              diff: {
                status: { from: appointment.status, to: dto.status },
              } as unknown as Prisma.InputJsonValue,
              reason: dto.reason || null,
              changedById: actorId,
            },
          },
        },
        include: {
          customer: true,
          section: true,
          services: {
            include: { service: true, performer: true },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'APPOINTMENT_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'APPOINTMENT',
      details: {
        appointmentNumber: appointment.appointmentNumber,
        fromStatus: appointment.status,
        toStatus: dto.status,
        reason: dto.reason,
      },
    });

    return this.mapToResponse(updated);
  }

  /**
   * Update appointment general notes or service lines before service begins.
   */
  async update(id: string, dto: UpdateAppointmentDto, actorId: string): Promise<AppointmentResponseDto> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        customer: true,
        section: true,
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    if (
      appointment.status !== AppointmentStatus.BOOKED &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        `Cannot update appointment details in status '${appointment.status}'. Only BOOKED or CONFIRMED appointments can be edited.`,
      );
    }

    const diff: Record<string, { from: unknown; to: unknown }> = {};
    if (dto.notes !== undefined && dto.notes !== appointment.notes) {
      diff.notes = { from: appointment.notes, to: dto.notes };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // If service lines are being replaced
      if (dto.services && dto.services.length > 0) {
        // Validate services and performers
        const serviceIds = dto.services.map((s) => s.serviceId);
        const servicesInDb = await tx.service.findMany({
          where: { id: { in: serviceIds } },
        });
        const serviceMap = new Map(servicesInDb.map((s) => [s.id, s]));

        const performerIds = dto.services.map((s) => s.performerId);
        const performersInDb = await tx.employee.findMany({
          where: { id: { in: performerIds } },
          include: { designation: true },
        });
        const performerMap = new Map(performersInDb.map((p) => [p.id, p]));

        // Calculate intervals
        let currentCursor = new Date(appointment.startTime.getTime());
        let totalDurationMinutes = 0;
        const newLines: {
          serviceId: string;
          performerId: string;
          price: Prisma.Decimal;
          durationMinutes: number;
          startTime: Date;
          endTime: Date;
          sequenceOrder: number;
          notes?: string | null;
        }[] = [];

        for (let i = 0; i < dto.services.length; i++) {
          const line = dto.services[i];
          const srv = serviceMap.get(line.serviceId);
          if (!srv || !srv.isActive || srv.sectionId !== appointment.sectionId) {
            throw new BadRequestException(`Service ${line.serviceId} is invalid or inactive`);
          }

          const emp = performerMap.get(line.performerId);
          if (!emp || !emp.isActive || !emp.designation?.canPerformServices) {
            throw new BadRequestException(`Employee ${line.performerId} is not an active eligible stylist`);
          }

          const duration = line.durationMinutes ?? srv.durationMinutes;
          if (!duration || duration <= 0) {
            throw new BadRequestException(`Explicit duration required for service ${srv.name}`);
          }

          const lineStart = new Date(currentCursor.getTime());
          const lineEnd = new Date(lineStart.getTime() + duration * 60 * 1000);
          currentCursor = lineEnd;
          totalDurationMinutes += duration;

          newLines.push({
            serviceId: line.serviceId,
            performerId: line.performerId,
            price: srv.price,
            durationMinutes: duration,
            startTime: lineStart,
            endTime: lineEnd,
            sequenceOrder: i + 1,
            notes: line.notes || null,
          });
        }

        // Advisory lock performers
        const sortedPids = [...new Set(performerIds)].sort();
        for (const pid of sortedPids) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('employee:' || ${pid}::text));`;
        }

        // Check conflicts
        for (const line of newLines) {
          const conflict = await tx.appointmentService.findFirst({
            where: {
              performerId: line.performerId,
              appointmentId: { not: id },
              appointment: {
                status: { in: ACTIVE_RESERVING_STATUSES },
              },
              startTime: { lt: line.endTime },
              endTime: { gt: line.startTime },
            },
            include: { appointment: true },
          });

          if (conflict) {
            throw new ConflictException(
              `Performer is already scheduled for appointment ${conflict.appointment.appointmentNumber} during this time`,
            );
          }
        }

        // Delete existing lines and recreate
        await tx.appointmentService.deleteMany({ where: { appointmentId: id } });
        await tx.appointmentService.createMany({
          data: newLines.map((line) => ({
            appointmentId: id,
            serviceId: line.serviceId,
            performerId: line.performerId,
            price: line.price,
            durationMinutes: line.durationMinutes,
            startTime: line.startTime,
            endTime: line.endTime,
            sequenceOrder: line.sequenceOrder,
            notes: line.notes,
          })),
        });

        diff.services = {
          from: appointment.services.map((s) => s.service.name),
          to: newLines.map((l) => serviceMap.get(l.serviceId)?.name),
        };

        await tx.appointment.update({
          where: { id },
          data: {
            endTime: currentCursor,
            totalDurationMinutes,
          },
        });
      }

      return tx.appointment.update({
        where: { id },
        data: {
          notes: dto.notes !== undefined ? dto.notes : appointment.notes,
          updatedById: actorId,
          history: {
            create: {
              changeType: AppointmentChangeType.DETAILS_UPDATED,
              actionSummary: 'Appointment details updated',
              diff: Object.keys(diff).length > 0 ? (diff as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
              reason: dto.reason || null,
              changedById: actorId,
            },
          },
        },
        include: {
          customer: true,
          section: true,
          services: {
            include: { service: true, performer: true },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'APPOINTMENT_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'APPOINTMENT',
      details: {
        appointmentNumber: appointment.appointmentNumber,
        changedFields: Object.keys(diff),
      },
    });

    return this.mapToResponse(updated);
  }

  /**
   * Retrieve paginated appointments list with search and filters.
   */
  async findAll(filter: AppointmentFilterDto): Promise<PaginatedAppointmentsResponseDto> {
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.AppointmentWhereInput = {};

    if (filter.status) {
      where.status = filter.status;
    }

    if (filter.sectionId) {
      where.sectionId = filter.sectionId;
    }

    if (filter.customerId) {
      where.customerId = filter.customerId;
    }

    if (filter.performerId) {
      where.services = {
        some: {
          performerId: filter.performerId,
        },
      };
    }

    if (filter.startDate || filter.endDate) {
      where.startTime = {};
      if (filter.startDate) {
        where.startTime.gte = new Date(filter.startDate);
      }
      if (filter.endDate) {
        where.startTime.lte = new Date(filter.endDate);
      }
    }

    if (filter.search && filter.search.trim()) {
      const term = filter.search.trim();
      where.OR = [
        { appointmentNumber: { contains: term, mode: 'insensitive' } },
        { customer: { fullName: { contains: term, mode: 'insensitive' } } },
        { customer: { mobileNumber: { contains: term } } },
        { customer: { customerCode: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startTime: 'desc' },
        include: {
          customer: true,
          section: true,
          services: {
            include: { service: true, performer: true },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return {
      items: items.map((a) => this.mapToResponse(a)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Calendar view query returning all appointments in a date range.
   */
  async findCalendar(query: AppointmentCalendarQueryDto): Promise<AppointmentResponseDto[]> {
    const where: Prisma.AppointmentWhereInput = {
      startTime: {
        gte: new Date(query.startDate),
        lte: new Date(query.endDate),
      },
    };

    if (query.sectionId) {
      where.sectionId = query.sectionId;
    }

    if (query.performerId) {
      where.services = {
        some: {
          performerId: query.performerId,
        },
      };
    }

    const items = await this.prisma.appointment.findMany({
      where,
      orderBy: { startTime: 'asc' },
      include: {
        customer: true,
        section: true,
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
      },
    });

    return items.map((a) => this.mapToResponse(a));
  }

  /**
   * Retrieve single appointment profile by UUID.
   */
  async findOne(id: string): Promise<AppointmentResponseDto> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        customer: true,
        section: true,
        services: {
          include: { service: true, performer: true },
          orderBy: { sequenceOrder: 'asc' },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    return this.mapToResponse(appointment);
  }

  /**
   * Fetch complete change history log for an appointment.
   */
  async findHistory(id: string): Promise<AppointmentHistoryResponseDto[]> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    const history = await this.prisma.appointmentHistory.findMany({
      where: { appointmentId: id },
      orderBy: { createdAt: 'desc' },
    });

    // Populate user full names if present
    const userIds = history.map((h) => h.changedById).filter(Boolean) as string[];
    const users = await this.prisma.userAccount.findMany({
      where: { id: { in: userIds } },
      select: { id: true, fullName: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u.fullName]));

    return history.map((h) => ({
      id: h.id,
      appointmentId: h.appointmentId,
      changeType: h.changeType,
      diff: h.diff as Record<string, unknown> | null,
      reason: h.reason,
      actionSummary: h.actionSummary,
      changedById: h.changedById,
      changedByName: h.changedById ? userMap.get(h.changedById) || null : null,
      createdAt: h.createdAt.toISOString(),
    }));
  }

  /**
   * Helper mapper to convert Prisma appointment entities into clean typed DTOs.
   */
  private mapToResponse(appointment: any): AppointmentResponseDto {
    return {
      id: appointment.id,
      appointmentNumber: appointment.appointmentNumber,
      customerId: appointment.customerId,
      customer: {
        id: appointment.customer.id,
        customerCode: appointment.customer.customerCode,
        fullName: appointment.customer.fullName,
        mobileNumber: appointment.customer.mobileNumber,
        normalizedMobileNumber: appointment.customer.normalizedMobileNumber,
      },
      sectionId: appointment.sectionId,
      section: {
        id: appointment.section.id,
        code: appointment.section.code,
        name: appointment.section.name,
      },
      appointmentDate: appointment.appointmentDate instanceof Date
        ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(appointment.appointmentDate)
        : String(appointment.appointmentDate).slice(0, 10),
      startTime: appointment.startTime.toISOString(),
      endTime: appointment.endTime.toISOString(),
      totalDurationMinutes: appointment.totalDurationMinutes,
      status: appointment.status,
      notes: appointment.notes,
      cancellationReason: appointment.cancellationReason,
      createdById: appointment.createdById,
      updatedById: appointment.updatedById,
      createdAt: appointment.createdAt.toISOString(),
      updatedAt: appointment.updatedAt.toISOString(),
      services: (appointment.services || []).map((s: any) => ({
        id: s.id,
        serviceId: s.serviceId,
        serviceName: s.service?.name || 'Unknown Service',
        serviceCode: s.service?.serviceCode || '',
        performerId: s.performerId,
        performerName:
          s.performer?.displayName || s.performer?.nameWithInitials || s.performer?.fullName || 'Unknown Stylist',
        price: s.price ? Number(s.price).toFixed(2) : '0.00',
        durationMinutes: s.durationMinutes,
        startTime: s.startTime.toISOString(),
        endTime: s.endTime.toISOString(),
        sequenceOrder: s.sequenceOrder,
        notes: s.notes,
      })),
    };
  }
}
