import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { TokenService } from './token.service';
import { PrismaService } from '@/database/prisma.service';

describe('TokenService - Refresh Token Rotation & Concurrency', () => {
  let service: TokenService;
  let prismaMock: any;
  let jwtMock: any;
  let configMock: any;

  beforeEach(async () => {
    prismaMock = {
      refreshSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prismaMock)),
    };

    jwtMock = {
      signAsync: jest.fn().mockResolvedValue('mock-signed-jwt-token'),
      verifyAsync: jest.fn(),
    };

    configMock = {
      get: jest.fn((key: string, defaultValue?: any) => {
        if (key === 'jwt.accessExpiresIn') return '15m';
        if (key === 'jwt.accessSecret') return 'test-secret';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = module.get<TokenService>(TokenService);
  });

  describe('signAccessToken', () => {
    it('signs access token with 15-minute expiration requirement', async () => {
      const payload = {
        sub: 'user-123',
        username: 'cashier1',
        email: 'cashier@hairavenue.local',
        roles: ['CASHIER'],
        permissions: ['pos.read', 'invoices.create'],
      };

      const token = await service.signAccessToken(payload);
      expect(token).toBe('mock-signed-jwt-token');
      expect(jwtMock.signAsync).toHaveBeenCalledWith(payload, {
        secret: 'test-secret',
        expiresIn: '15m',
      });
    });
  });

  describe('rotateRefreshToken', () => {
    it('successfully rotates a valid refresh session and creates new replacement', async () => {
      const initialSession = {
        id: 'session-1',
        userId: 'user-123',
        tokenHash: service.hashToken('valid-raw-token'),
        isRevoked: false,
        expiresAt: new Date(Date.now() + 60000),
        replacedByTokenHash: null,
        user: { id: 'user-123', isActive: true },
      };

      prismaMock.refreshSession.findUnique.mockResolvedValueOnce(initialSession);
      prismaMock.refreshSession.updateMany.mockResolvedValueOnce({ count: 1 });
      prismaMock.refreshSession.create.mockResolvedValueOnce({});

      const result = await service.rotateRefreshToken({
        rawToken: 'valid-raw-token',
        userAgent: 'Chrome',
        ipAddress: '127.0.0.1',
      });

      expect(result.userId).toBe('user-123');
      expect(result.newRefreshToken).toBeDefined();
      expect(prismaMock.refreshSession.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'session-1', isRevoked: false, replacedByTokenHash: null },
        }),
      );
    });

    it('handles concurrent refresh requests within 30s grace period without revoking sessions', async () => {
      const rotatedSession = {
        id: 'session-1',
        userId: 'user-123',
        tokenHash: service.hashToken('already-rotated-raw-token'),
        isRevoked: true,
        expiresAt: new Date(Date.now() + 60000),
        replacedByTokenHash: 'replacement-token-hash-1',
        user: { id: 'user-123', isActive: true },
      };

      const activeReplacement = {
        id: 'session-2',
        userId: 'user-123',
        tokenHash: 'replacement-token-hash-1',
        isRevoked: false,
        expiresAt: new Date(Date.now() + 600000),
        createdAt: new Date(Date.now() - 5000), // 5 seconds ago (within 30s grace window)
        user: { id: 'user-123', isActive: true },
      };

      prismaMock.refreshSession.findUnique
        .mockResolvedValueOnce(rotatedSession) // first lookup
        .mockResolvedValueOnce(activeReplacement); // replacement lookup

      prismaMock.refreshSession.create.mockResolvedValueOnce({});

      const result = await service.rotateRefreshToken({
        rawToken: 'already-rotated-raw-token',
      });

      expect(result.userId).toBe('user-123');
      expect(result.newRefreshToken).toBeDefined();
      // Verifies that revokeAllUserSessions was NOT called!
      expect(prismaMock.refreshSession.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-123', isRevoked: false },
          data: { isRevoked: true },
        }),
      );
    });

    it('revokes all sessions on replay attack outside the 30s grace period', async () => {
      const replayedSession = {
        id: 'session-old',
        userId: 'user-123',
        tokenHash: service.hashToken('stolen-token'),
        isRevoked: true,
        expiresAt: new Date(Date.now() + 60000),
        replacedByTokenHash: 'old-replacement-hash',
        user: { id: 'user-123', isActive: true },
      };

      const oldReplacement = {
        id: 'session-old-2',
        userId: 'user-123',
        tokenHash: 'old-replacement-hash',
        isRevoked: false,
        expiresAt: new Date(Date.now() + 600000),
        createdAt: new Date(Date.now() - 45000), // 45 seconds ago (outside 30s grace window)
        user: { id: 'user-123', isActive: true },
      };

      prismaMock.refreshSession.findUnique
        .mockResolvedValueOnce(replayedSession)
        .mockResolvedValueOnce(oldReplacement);

      await expect(
        service.rotateRefreshToken({ rawToken: 'stolen-token' }),
      ).rejects.toThrow(UnauthorizedException);

      // Verifies security action: revokes all sessions
      expect(prismaMock.refreshSession.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-123', isRevoked: false },
        data: { isRevoked: true },
      });
    });

    it('rejects expired refresh token', async () => {
      const expiredSession = {
        id: 'session-expired',
        userId: 'user-123',
        tokenHash: service.hashToken('expired-token'),
        isRevoked: false,
        expiresAt: new Date(Date.now() - 1000), // in the past
        replacedByTokenHash: null,
        user: { id: 'user-123', isActive: true },
      };

      prismaMock.refreshSession.findUnique.mockResolvedValueOnce(expiredSession);

      await expect(
        service.rotateRefreshToken({ rawToken: 'expired-token' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
