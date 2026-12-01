import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { ManagerApprovalPinService } from './services/manager-approval-pin.service';
import {
  EnrollManagerPinDto,
  ChangeManagerPinDto,
  ResetManagerPinDto,
  ManagerPinStatusResponseDto,
} from './dto';

@ApiTags('Manager Approval PIN')
@ApiBearerAuth()
@Controller('manager-pin')
export class ManagerPinController {
  constructor(private readonly managerApprovalPinService: ManagerApprovalPinService) {}

  @Get('status')
  @RequirePermissions('payments.manage_own_approval_pin')
  @ApiOperation({
    summary: 'Get Approval PIN Status',
    description: 'Retrieves approval PIN enrollment status, lockout state, and last updated timestamp for the current manager',
  })
  @ApiResponse({ status: 200, description: 'PIN status retrieved successfully', type: ManagerPinStatusResponseDto })
  async getStatus(@CurrentUser() user: CurrentUserDto): Promise<ManagerPinStatusResponseDto> {
    return this.managerApprovalPinService.getPinStatus(user.id);
  }

  @Post('enroll')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.manage_own_approval_pin')
  @ApiOperation({
    summary: 'Enroll Private Approval PIN',
    description: 'Enrolls a private manager approval PIN (4-8 digits) with mandatory login password re-authentication',
  })
  @ApiResponse({ status: 200, description: 'Approval PIN enrolled successfully', type: ManagerPinStatusResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid PIN format or mismatch' })
  @ApiResponse({ status: 401, description: 'Invalid login password re-authentication' })
  async enroll(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: EnrollManagerPinDto,
  ): Promise<ManagerPinStatusResponseDto> {
    return this.managerApprovalPinService.enrollPin(user.id, dto);
  }

  @Post('change')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.manage_own_approval_pin')
  @ApiOperation({
    summary: 'Change Private Approval PIN',
    description: 'Changes an existing private manager approval PIN requiring current password and current PIN verification',
  })
  @ApiResponse({ status: 200, description: 'Approval PIN changed successfully', type: ManagerPinStatusResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid PIN or not enrolled' })
  @ApiResponse({ status: 401, description: 'Incorrect current PIN or password' })
  @ApiResponse({ status: 403, description: 'PIN currently locked out' })
  async change(
    @CurrentUser() user: CurrentUserDto,
    @Body() dto: ChangeManagerPinDto,
  ): Promise<ManagerPinStatusResponseDto> {
    return this.managerApprovalPinService.changePin(user.id, dto);
  }

  @Post('reset/:userId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('payments.manage_pin_reset')
  @ApiOperation({
    summary: 'Admin Reset Manager Approval PIN',
    description: 'Administrative reset of a manager approval PIN credential with audited justification',
  })
  @ApiResponse({ status: 200, description: 'PIN credential cleared successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async reset(
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser() adminUser: CurrentUserDto,
    @Body() dto: ResetManagerPinDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.managerApprovalPinService.resetPin(targetUserId, adminUser.id, dto);
  }
}

