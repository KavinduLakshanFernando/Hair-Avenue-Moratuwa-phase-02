import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { AuditService } from './audit.service';
import { PrismaService } from '@/database/prisma.service';

describe('AuthService', () => {
  let authService: AuthService;
  let prisma: PrismaService;
  let passwordService: PasswordService;
  let tokenService: TokenService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            userAccount: {
              findFirst: jest.fn(),
              findUnique: jest.fn(),
              update: jest.fn(),
            },
            refreshSession: {
              updateMany: jest.fn(),
            },
            $transaction: jest.fn((promises) => Promise.all(promises)),
          },
        },
        {
          provide: PasswordService,
          useValue: {
            verify: jest.fn(),
            hash: jest.fn().mockResolvedValue('hashed_password'),
            validatePasswordStrength: jest.fn().mockReturnValue({ isValid: true }),
          },
        },
        {
          provide: TokenService,
          useValue: {
            signAccessToken: jest.fn().mockResolvedValue('access_token_jwt'),
            createRefreshSession: jest.fn().mockResolvedValue({
              refreshToken: 'refresh_token_hex',
              expiresAt: new Date(),
            }),
            rotateRefreshToken: jest.fn(),
            revokeSession: jest.fn(),
            revokeAllUserSessions: jest.fn(),
          },
        },
        {
          provide: AuditService,
          useValue: {
            logEvent: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
    passwordService = module.get<PasswordService>(PasswordService);
    tokenService = module.get<TokenService>(TokenService);
  });

  it('should authenticate active user with correct password', async () => {
    const mockUser = {
      id: 'user-1',
      username: 'admin',
      email: 'admin@hairavenue.local',
      fullName: 'Administrator',
      passwordHash: 'hash',
      isActive: true,
      roles: [{ role: { name: 'ADMIN', permissions: [] } }],
    };

    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(mockUser as any);
    jest.spyOn(passwordService, 'verify').mockResolvedValue(true);

    const result = await authService.login(
      { username: 'admin', password: 'Password@123' },
      { ipAddress: '127.0.0.1' },
    );

    expect(result).toHaveProperty('accessToken', 'access_token_jwt');
    expect(result).toHaveProperty('refreshToken', 'refresh_token_hex');
    expect(result.user.username).toBe('admin');
  });

  it('should reject login if user does not exist without revealing user existence', async () => {
    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(null);

    await expect(
      authService.login(
        { username: 'nonexistent', password: 'Password@123' },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject login if user account is deactivated', async () => {
    const mockUser = {
      id: 'user-2',
      username: 'inactive_user',
      email: 'inactive@hairavenue.local',
      isActive: false,
      passwordHash: 'hash',
      roles: [],
    };

    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(mockUser as any);

    await expect(
      authService.login(
        { username: 'inactive_user', password: 'Password@123' },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow('Account is deactivated');
  });

  it('should reject login if password does not match', async () => {
    const mockUser = {
      id: 'user-1',
      username: 'admin',
      email: 'admin@hairavenue.local',
      isActive: true,
      passwordHash: 'hash',
      roles: [],
    };

    jest.spyOn(prisma.userAccount, 'findFirst').mockResolvedValue(mockUser as any);
    jest.spyOn(passwordService, 'verify').mockResolvedValue(false);

    await expect(
      authService.login(
        { username: 'admin', password: 'WrongPassword' },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject change password if current password does not match', async () => {
    const mockUser = {
      id: 'user-1',
      username: 'admin',
      passwordHash: 'existing_hash',
    };

    jest.spyOn(prisma.userAccount, 'findUnique').mockResolvedValue(mockUser as any);
    jest.spyOn(passwordService, 'verify').mockResolvedValue(false);

    await expect(
      authService.changePassword(
        'user-1',
        { currentPassword: 'WrongOldPassword', newPassword: 'NewPassword@2026!' },
        { ipAddress: '127.0.0.1' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

