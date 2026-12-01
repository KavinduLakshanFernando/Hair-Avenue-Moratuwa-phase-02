import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { PasswordService } from '@/modules/auth/services/password.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  EnrollManagerPinDto,
  ChangeManagerPinDto,
  ResetManagerPinDto,
  ManagerPinStatusResponseDto,
} from '../dto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

@Injectable()
export class ManagerApprovalPinService {
  private readonly logger = new Logger(ManagerApprovalPinService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Check approval PIN configuration and lockout status for a user
   */
  async getPinStatus(userId: string): Promise<ManagerPinStatusResponseDto> {
    const cred = await this.prisma.managerApprovalCredential.findUnique({
      where: { userId },
    });

    if (!cred) {
      return {
        isEnrolled: false,
        isLocked: false,
        lockedUntil: null,
        lastChangedAt: null,
      };
    }

    const now = new Date();
    const isLocked = Boolean(cred.pinLockedUntil && cred.pinLockedUntil > now);

    return {
      isEnrolled: true,
      isLocked,
      lockedUntil: isLocked && cred.pinLockedUntil ? cred.pinLockedUntil.toISOString() : null,
      lastChangedAt: cred.lastPinChangedAt.toISOString(),
    };
  }

  /**
   * Enroll a new private approval PIN (requires login password re-authentication)
   */
  async enrollPin(userId: string, dto: EnrollManagerPinDto): Promise<ManagerPinStatusResponseDto> {
    if (dto.newPin !== dto.confirmPin) {
      throw new BadRequestException('New PIN and confirmation PIN do not match');
    }

    if (!/^\d{4,8}$/.test(dto.newPin)) {
      throw new BadRequestException('Approval PIN must be between 4 and 8 numeric digits');
    }

    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Active user account not found');
    }

    // Re-authenticate using current login password
    const isPasswordValid = await this.passwordService.verify(user.passwordHash, dto.currentPassword);
    if (!isPasswordValid) {
      await this.auditService.logEvent({
        action: 'MANAGER_APPROVAL_PIN_ENROLL_FAILED',
        status: 'FAILURE',
        actorId: userId,
        actorUsername: user.username,
        targetId: userId,
        targetType: 'USER',
        details: { reason: 'Password re-authentication failed during PIN enrollment' },
      });
      throw new UnauthorizedException('Invalid login password. Identity re-authentication failed.');
    }

    // Hash the private approval PIN with Argon2id
    const pinHash = await this.passwordService.hash(dto.newPin);

    await this.prisma.managerApprovalCredential.upsert({
      where: { userId },
      update: {
        pinHash,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        lastPinChangedAt: new Date(),
      },
      create: {
        userId,
        pinHash,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        lastPinChangedAt: new Date(),
      },
    });

    await this.auditService.logEvent({
      action: 'MANAGER_APPROVAL_PIN_ENROLLED',
      status: 'SUCCESS',
      actorId: userId,
      actorUsername: user.username,
      targetId: userId,
      targetType: 'USER',
      details: { note: 'Private manager approval PIN successfully enrolled' },
    });

    this.logger.log(`Approval PIN enrolled successfully for user ${user.username}`);
    return this.getPinStatus(userId);
  }

  /**
   * Change existing private approval PIN
   */
  async changePin(userId: string, dto: ChangeManagerPinDto): Promise<ManagerPinStatusResponseDto> {
    if (dto.newPin !== dto.confirmPin) {
      throw new BadRequestException('New PIN and confirmation PIN do not match');
    }

    if (!/^\d{4,8}$/.test(dto.newPin)) {
      throw new BadRequestException('Approval PIN must be between 4 and 8 numeric digits');
    }

    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
      include: { managerApprovalCredential: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Active user account not found');
    }

    const cred = user.managerApprovalCredential;
    if (!cred) {
      throw new BadRequestException('No approval PIN is currently enrolled. Please enroll your PIN first.');
    }

    // Check if locked
    const now = new Date();
    if (cred.pinLockedUntil && cred.pinLockedUntil > now) {
      const minutesRemaining = Math.ceil((cred.pinLockedUntil.getTime() - now.getTime()) / 60000);
      throw new ForbiddenException(
        `Approval PIN is currently locked due to previous failed attempts. Please try again after ${minutesRemaining} minute(s) or contact an administrator.`,
      );
    }

    // Re-authenticate login password
    const isPasswordValid = await this.passwordService.verify(user.passwordHash, dto.currentPassword);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid login password. Identity re-authentication failed.');
    }

    // Verify current PIN
    const isPinValid = await this.passwordService.verify(cred.pinHash, dto.currentPin);
    if (!isPinValid) {
      const failedAttempts = cred.failedPinAttempts + 1;
      const isNowLocked = failedAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = isNowLocked ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null;

      await this.prisma.managerApprovalCredential.update({
        where: { userId },
        data: {
          failedPinAttempts: failedAttempts,
          pinLockedUntil: lockedUntil,
        },
      });

      await this.auditService.logEvent({
        action: isNowLocked ? 'MANAGER_APPROVAL_PIN_LOCKED' : 'MANAGER_APPROVAL_PIN_FAILED',
        status: 'FAILURE',
        actorId: userId,
        actorUsername: user.username,
        targetId: userId,
        targetType: 'USER',
        details: {
          attempt: failedAttempts,
          maxAttempts: MAX_FAILED_ATTEMPTS,
          context: 'PIN change attempt',
        },
      });

      if (isNowLocked) {
        throw new ForbiddenException(
          `Incorrect current approval PIN. Maximum attempts exceeded. Your PIN has been temporarily locked for ${LOCKOUT_MINUTES} minutes.`,
        );
      }
      throw new UnauthorizedException(
        `Incorrect current approval PIN. Attempt ${failedAttempts} of ${MAX_FAILED_ATTEMPTS}.`,
      );
    }

    // Hash new PIN
    const pinHash = await this.passwordService.hash(dto.newPin);

    await this.prisma.managerApprovalCredential.update({
      where: { userId },
      data: {
        pinHash,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        lastPinChangedAt: new Date(),
      },
    });

    await this.auditService.logEvent({
      action: 'MANAGER_APPROVAL_PIN_CHANGED',
      status: 'SUCCESS',
      actorId: userId,
      actorUsername: user.username,
      targetId: userId,
      targetType: 'USER',
      details: { note: 'Private manager approval PIN changed successfully' },
    });

    return this.getPinStatus(userId);
  }

  /**
   * Administrative reset of a manager's PIN (clears credential, requiring manager to re-enroll)
   */
  async resetPin(
    targetUserId: string,
    adminUserId: string,
    dto: ResetManagerPinDto,
  ): Promise<{ success: boolean; message: string }> {
    const targetUser = await this.prisma.userAccount.findUnique({
      where: { id: targetUserId },
      include: { managerApprovalCredential: true },
    });

    if (!targetUser) {
      throw new NotFoundException(`User with ID '${targetUserId}' was not found`);
    }

    if (targetUser.managerApprovalCredential) {
      await this.prisma.managerApprovalCredential.delete({
        where: { userId: targetUserId },
      });
    }

    await this.auditService.logEvent({
      action: 'MANAGER_APPROVAL_PIN_RESET',
      status: 'SUCCESS',
      actorId: adminUserId,
      targetId: targetUserId,
      targetType: 'USER',
      details: {
        targetUsername: targetUser.username,
        justification: dto.reason.trim(),
      },
    });

    this.logger.log(`Approval PIN for user ${targetUser.username} was reset by admin ${adminUserId}`);
    return {
      success: true,
      message: `Approval PIN for user ${targetUser.username} has been reset. The user must enroll a new PIN before approving transactions.`,
    };
  }

  /**
   * Verify manager approval PIN for a financial operation
   * Enforces lockout protection after 5 consecutive failures.
   */
  async verifyPin(userId: string, pin: string): Promise<boolean> {
    const cred = await this.prisma.managerApprovalCredential.findUnique({
      where: { userId },
      include: { user: { select: { id: true, username: true, isActive: true } } },
    });

    if (!cred || !cred.user.isActive) {
      throw new BadRequestException(
        'You do not have a private manager approval PIN configured. Please enroll your approval PIN first.',
      );
    }

    const now = new Date();
    // Check if locked
    if (cred.pinLockedUntil && cred.pinLockedUntil > now) {
      const minutesRemaining = Math.ceil((cred.pinLockedUntil.getTime() - now.getTime()) / 60000);
      throw new ForbiddenException(
        `Approval PIN is temporarily locked due to 5 consecutive failed attempts. Please try again after ${minutesRemaining} minute(s) or contact an administrator for a PIN reset.`,
      );
    }

    // Verify hash
    const isValid = await this.passwordService.verify(cred.pinHash, pin);

    if (isValid) {
      // Reset failed attempts on success
      if (cred.failedPinAttempts > 0 || cred.pinLockedUntil) {
        await this.prisma.managerApprovalCredential.update({
          where: { userId },
          data: {
            failedPinAttempts: 0,
            pinLockedUntil: null,
          },
        });
      }
      return true;
    }

    // Invalid PIN handling
    const failedAttempts = cred.failedPinAttempts + 1;
    const isNowLocked = failedAttempts >= MAX_FAILED_ATTEMPTS;
    const lockedUntil = isNowLocked ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null;

    await this.prisma.managerApprovalCredential.update({
      where: { userId },
      data: {
        failedPinAttempts: failedAttempts,
        pinLockedUntil: lockedUntil,
      },
    });

    await this.auditService.logEvent({
      action: isNowLocked ? 'MANAGER_APPROVAL_PIN_LOCKED' : 'MANAGER_APPROVAL_PIN_FAILED',
      status: 'FAILURE',
      actorId: userId,
      actorUsername: cred.user.username,
      targetId: userId,
      targetType: 'USER',
      details: {
        attempt: failedAttempts,
        maxAttempts: MAX_FAILED_ATTEMPTS,
      },
    });

    if (isNowLocked) {
      throw new ForbiddenException(
        `Incorrect approval PIN. Maximum attempts (${MAX_FAILED_ATTEMPTS}) exceeded. Your approval PIN has been temporarily locked for ${LOCKOUT_MINUTES} minutes.`,
      );
    }

    throw new UnauthorizedException(
      `Incorrect manager approval PIN. Attempt ${failedAttempts} of ${MAX_FAILED_ATTEMPTS}.`,
    );
  }
}

