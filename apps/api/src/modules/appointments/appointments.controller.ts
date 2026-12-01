import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AppointmentsService } from './appointments.service';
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
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get('calendar')
  @RequirePermissions('appointments.read')
  @ApiOperation({
    summary: 'Calendar view schedule query',
    description: 'Fetch all appointments in a given date range for calendar visualization with optional section/performer filters.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of scheduled appointments within the calendar window',
    type: [AppointmentResponseDto],
  })
  async findCalendar(
    @Query() query: AppointmentCalendarQueryDto,
  ): Promise<AppointmentResponseDto[]> {
    return this.appointmentsService.findCalendar(query);
  }

  @Get()
  @RequirePermissions('appointments.read')
  @ApiOperation({
    summary: 'List paginated appointments',
    description: 'Query appointments with multi-criteria search, status filtering, date range, section, performer, and pagination.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Paginated list of appointment records',
    type: PaginatedAppointmentsResponseDto,
  })
  async findAll(
    @Query() filter: AppointmentFilterDto,
  ): Promise<PaginatedAppointmentsResponseDto> {
    return this.appointmentsService.findAll(filter);
  }

  @Post()
  @RequirePermissions('appointments.create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new appointment',
    description: 'Schedule a new salon appointment with multi-service sequencing, performer conflict checking, and atomic number generation.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Appointment successfully scheduled',
    type: AppointmentResponseDto,
  })
  async create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.create(dto, user.id);
  }

  @Get(':id')
  @RequirePermissions('appointments.read')
  @ApiOperation({
    summary: 'Get appointment details',
    description: 'Retrieve full appointment profile including customer, section, and sequenced service lines with assigned stylists.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointment details',
    type: AppointmentResponseDto,
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('appointments.update')
  @ApiOperation({
    summary: 'Update appointment details',
    description: 'Modify notes or service lines for an appointment before service commences.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointment successfully updated',
    type: AppointmentResponseDto,
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.update(id, dto, user.id);
  }

  @Patch(':id/reschedule')
  @RequirePermissions('appointments.reschedule')
  @ApiOperation({
    summary: 'Reschedule an appointment',
    description: 'Shift appointment date and start time with concurrency-safe performer conflict verification.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointment successfully rescheduled',
    type: AppointmentResponseDto,
  })
  async reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleAppointmentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.reschedule(id, dto, user.id);
  }

  @Patch(':id/status')
  @RequirePermissions('appointments.manage_status')
  @ApiOperation({
    summary: 'Transition appointment lifecycle status',
    description: 'Advance status (e.g. BOOKED -> CONFIRMED -> CHECKED_IN -> IN_SERVICE -> COMPLETED) according to the approved state transition matrix.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Status successfully transitioned',
    type: AppointmentResponseDto,
  })
  async changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeAppointmentStatusDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.changeStatus(id, dto, user.id);
  }

  @Post(':id/cancel')
  @RequirePermissions('appointments.cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel an appointment',
    description: 'Cancel a scheduled appointment with a documented justification reason, releasing reserved staff time slots.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointment successfully cancelled',
    type: AppointmentResponseDto,
  })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelAppointmentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentsService.cancel(id, dto, user.id);
  }

  @Get(':id/history')
  @RequirePermissions('appointments.view_history')
  @ApiOperation({
    summary: 'Get appointment change history',
    description: 'Retrieve immutable history log with diffs, reasons, and user attribution.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of appointment history log entries',
    type: [AppointmentHistoryResponseDto],
  })
  async findHistory(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentHistoryResponseDto[]> {
    return this.appointmentsService.findHistory(id);
  }
}

