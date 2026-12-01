import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '@/database/prisma.service';
import { PasswordService } from '@/modules/auth/services/password.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { TokenService } from '@/modules/auth/services/token.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: {
            userAccount: {
              findFirst: jest.fn(),
              findUnique: jest.fn(),
              findMany: jest.fn(),
              count: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
            },
            role: {
              findMany: jest.fn(),
            },
            userRole: {
              count: jest.fn(),
              create: jest.fn(),
              deleteMany: jest.fn(),
            },
            $transaction: jest.fn((callback) => callback(prisma)),
          },
        },
        {
          provide: PasswordService,
          useValue: {
            hash: jest.fn().mockResolvedValue('new_hash'),
            validatePasswordStrength: jest.fn().mockReturnValue({ isValid: true }),
          },
        },
        {
          provide: AuditService,
          useValue: {
            logEvent: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: TokenService,
          useValue: {
            revokeAllUserSessions: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should prevent non-admin user from creating an ADMIN role user', async () => {
    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(null);

    await expect(
      service.create(
        {
          username: 'newadmin',
          email: 'newadmin@hairavenue.local',
          fullName: 'New Admin',
          password: 'Password@2026!',
          roles: ['ADMIN'],
        },
        'cashier-1',
        ['CASHIER'], // Actor is only CASHIER
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject creating a user with already existing username', async () => {
    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue({
      id: 'existing-1',
      username: 'cashier1',
      email: 'other@hairavenue.local',
    } as any);

    await expect(
      service.create(
        {
          username: 'cashier1',
          email: 'different@hairavenue.local',
          fullName: 'Cashier One',
          password: 'Password@2026!',
          roles: ['CASHIER'],
        },
        'admin-1',
        ['ADMIN'],
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('should reject deactivating the last active administrator', async () => {
    const adminUser = {
      id: 'admin-1',
      username: 'admin',
      isActive: true,
      roles: [{ role: { name: 'ADMIN' } }],
    };

    jest.spyOn(prisma.userAccount, 'findUnique').mockResolvedValue(adminUser as any);
    jest.spyOn(prisma.userRole, 'count').mockResolvedValue(1); // Only 1 active admin!

    await expect(
      service.toggleStatus('admin-1', false, 'other-manager', { ipAddress: '127.0.0.1' }),
    ).rejects.toThrow('Cannot deactivate the last active administrator');
  });

  it('should prevent user from modifying their own roles', async () => {
    const targetUser = {
      id: 'user-1',
      username: 'user1',
      roles: [{ role: { name: 'CASHIER' } }],
    };

    jest.spyOn(prisma.userAccount, 'findUnique').mockResolvedValue(targetUser as any);

    await expect(
      service.assignRoles('user-1', ['ADMIN'], 'user-1', ['CASHIER'], { ipAddress: '127.0.0.1' }),
    ).rejects.toThrow(ForbiddenException);
  });

  describe('BUG-10: Employee Linking & Validation', () => {
    beforeEach(() => {
      jest.spyOn(prisma.role, 'findMany').mockResolvedValue([
        { id: 'role-cashier-id', name: 'CASHIER' } as any,
      ]);
    });

    it('should reject linking to an employee that does not exist', async () => {
      jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(null);
      (prisma as any).employee = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.create(
          {
            username: 'receptionist_new',
            email: 'rec@hairavenue.local',
            fullName: 'New Receptionist',
            password: 'Password@2026!',
            roles: ['CASHIER'],
            employeeId: 'non-existent-emp-id',
          },
          'admin-1',
          ['ADMIN'],
          { ipAddress: '127.0.0.1' },
        ),
      ).rejects.toThrow('Employee record with ID non-existent-emp-id not found.');
    });

    it('should reject linking to an employee that already has a user account linked', async () => {
      jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(null);
      (prisma as any).employee = {
        findUnique: jest.fn().mockResolvedValue({
          id: 'emp-1',
          fullName: 'Linked Staff',
          employeeCode: 'EMP-001',
          userAccount: { username: 'existing_account' },
        }),
      };

      await expect(
        service.create(
          {
            username: 'receptionist_new',
            email: 'rec@hairavenue.local',
            fullName: 'New Receptionist',
            password: 'Password@2026!',
            roles: ['CASHIER'],
            employeeId: 'emp-1',
          },
          'admin-1',
          ['ADMIN'],
          { ipAddress: '127.0.0.1' },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});

