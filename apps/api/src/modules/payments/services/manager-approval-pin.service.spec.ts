import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ManagerApprovalPinService } from './manager-approval-pin.service';
import { PrismaService } from '@/database/prisma.service';
import { PasswordService } from '@/modules/auth/services/password.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('ManagerApprovalPinService', () => {
  let service: ManagerApprovalPinService;
  let prisma: any;
  let passwordService: any;
  let auditService: any;

  const mockUser = {
    id: 'user-manager-1',
    username: 'manager_test',
    passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$dummyPasswordHash',
    isActive: true,
  };

  const mockCredential = {
    id: 'cred-1',
    userId: 'user-manager-1',
    pinHash: '$argon2id$v=19$m=65536,t=3,p=4$dummyPinHash',
    failedPinAttempts: 0,
    pinLockedUntil: null,
    lastPinChangedAt: new Date('2026-11-06T10:00:00Z'),
    user: mockUser,
  };

  beforeEach(async () => {
    prisma = {
      managerApprovalCredential: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      userAccount: {
        findUnique: jest.fn(),
      },
    };

    passwordService = {
      hash: jest.fn().mockResolvedValue('$argon2id$newHash'),
      verify: jest.fn(),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagerApprovalPinService,
        { provide: PrismaService, useValue: prisma },
        { provide: PasswordService, useValue: passwordService },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<ManagerApprovalPinService>(ManagerApprovalPinService);
  });

  describe('getPinStatus', () => {
    it('should return isEnrolled: false when no credential exists', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue(null);

      const status = await service.getPinStatus('user-manager-1');
      expect(status.isEnrolled).toBe(false);
      expect(status.isLocked).toBe(false);
      expect(status.lockedUntil).toBeNull();
    });

    it('should return isEnrolled: true and isLocked: false for active credential', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue(mockCredential);

      const status = await service.getPinStatus('user-manager-1');
      expect(status.isEnrolled).toBe(true);
      expect(status.isLocked).toBe(false);
      expect(status.lastChangedAt).toBe(mockCredential.lastPinChangedAt.toISOString());
    });

    it('should return isLocked: true when pinLockedUntil is in the future', async () => {
      const lockedUntil = new Date(Date.now() + 10 * 60 * 1000);
      prisma.managerApprovalCredential.findUnique.mockResolvedValue({
        ...mockCredential,
        failedPinAttempts: 5,
        pinLockedUntil: lockedUntil,
      });

      const status = await service.getPinStatus('user-manager-1');
      expect(status.isEnrolled).toBe(true);
      expect(status.isLocked).toBe(true);
      expect(status.lockedUntil).toBe(lockedUntil.toISOString());
    });
  });

  describe('enrollPin', () => {
    it('should reject if new PIN and confirmation PIN do not match', async () => {
      await expect(
        service.enrollPin('user-manager-1', {
          currentPassword: 'password123',
          newPin: '123456',
          confirmPin: '654321',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject non-numeric or invalid length PIN', async () => {
      await expect(
        service.enrollPin('user-manager-1', {
          currentPassword: 'password123',
          newPin: '12abc',
          confirmPin: '12abc',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if login password re-authentication fails', async () => {
      prisma.userAccount.findUnique.mockResolvedValue(mockUser);
      passwordService.verify.mockResolvedValue(false);

      await expect(
        service.enrollPin('user-manager-1', {
          currentPassword: 'wrongPassword',
          newPin: '123456',
          confirmPin: '123456',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MANAGER_APPROVAL_PIN_ENROLL_FAILED' }),
      );
    });

    it('should enroll PIN when password is valid and hash it with Argon2id', async () => {
      prisma.userAccount.findUnique.mockResolvedValue(mockUser);
      passwordService.verify.mockResolvedValue(true);
      prisma.managerApprovalCredential.upsert.mockResolvedValue(mockCredential);
      prisma.managerApprovalCredential.findUnique.mockResolvedValue(mockCredential);

      const status = await service.enrollPin('user-manager-1', {
        currentPassword: 'CorrectPassword!',
        newPin: '123456',
        confirmPin: '123456',
      });

      expect(passwordService.hash).toHaveBeenCalledWith('123456');
      expect(prisma.managerApprovalCredential.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-manager-1' },
          create: expect.objectContaining({ userId: 'user-manager-1', pinHash: '$argon2id$newHash' }),
        }),
      );
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MANAGER_APPROVAL_PIN_ENROLLED' }),
      );
      expect(status.isEnrolled).toBe(true);
    });
  });

  describe('verifyPin', () => {
    it('should throw BadRequestException if user has no PIN enrolled', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue(null);

      await expect(service.verifyPin('user-manager-1', '123456')).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if PIN is currently locked', async () => {
      const futureLock = new Date(Date.now() + 10 * 60 * 1000);
      prisma.managerApprovalCredential.findUnique.mockResolvedValue({
        ...mockCredential,
        failedPinAttempts: 5,
        pinLockedUntil: futureLock,
      });

      await expect(service.verifyPin('user-manager-1', '123456')).rejects.toThrow(ForbiddenException);
    });

    it('should return true and reset failed attempts on correct PIN', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue({
        ...mockCredential,
        failedPinAttempts: 2,
      });
      passwordService.verify.mockResolvedValue(true);

      const result = await service.verifyPin('user-manager-1', '123456');
      expect(result).toBe(true);
      expect(prisma.managerApprovalCredential.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-manager-1' },
          data: { failedPinAttempts: 0, pinLockedUntil: null },
        }),
      );
    });

    it('should increment failed attempts on incorrect PIN', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue({
        ...mockCredential,
        failedPinAttempts: 1,
      });
      passwordService.verify.mockResolvedValue(false);

      await expect(service.verifyPin('user-manager-1', '999999')).rejects.toThrow(UnauthorizedException);

      expect(prisma.managerApprovalCredential.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-manager-1' },
          data: { failedPinAttempts: 2, pinLockedUntil: null },
        }),
      );
    });

    it('should lock out after 5 consecutive failed attempts for 15 minutes', async () => {
      prisma.managerApprovalCredential.findUnique.mockResolvedValue({
        ...mockCredential,
        failedPinAttempts: 4,
      });
      passwordService.verify.mockResolvedValue(false);

      await expect(service.verifyPin('user-manager-1', '999999')).rejects.toThrow(ForbiddenException);

      expect(prisma.managerApprovalCredential.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-manager-1' },
          data: expect.objectContaining({
            failedPinAttempts: 5,
            pinLockedUntil: expect.any(Date),
          }),
        }),
      );
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MANAGER_APPROVAL_PIN_LOCKED' }),
      );
    });
  });

  describe('resetPin', () => {
    it('should delete credential and log audit event', async () => {
      prisma.userAccount.findUnique.mockResolvedValue({
        ...mockUser,
        managerApprovalCredential: mockCredential,
      });

      const res = await service.resetPin('user-manager-1', 'admin-id-1', {
        reason: 'Manager requested PIN reset',
      });

      expect(prisma.managerApprovalCredential.delete).toHaveBeenCalledWith({
        where: { userId: 'user-manager-1' },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MANAGER_APPROVAL_PIN_RESET' }),
      );
      expect(res.success).toBe(true);
    });
  });
});

