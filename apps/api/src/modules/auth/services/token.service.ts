import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/database/prisma.service';
import * as crypto from 'crypto';

export interface JwtPayload {
  sub: string;
  username: string;
  email: string;
  roles: string[];
  permissions: string[];
  iat?: number;
  exp?: number;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  generateRandomToken(): string {
    return crypto.randomBytes(40).toString('hex');
  }

  async signAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): Promise<string> {
    const secret = this.configService.get<string>(
      'jwt.accessSecret',
      'hair-avenue-access-secret-dev-2026-key',
    );
    const expiresIn = this.configService.get<string>('jwt.accessExpiresIn', '15m');

    return this.jwtService.signAsync(payload, {
      secret,
      expiresIn: expiresIn as unknown as number,
    });
  }

  async verifyAccessToken(token: string): Promise<JwtPayload> {
    const secret = this.configService.get<string>(
      'jwt.accessSecret',
      'hair-avenue-access-secret-dev-2026-key',
    );
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token, { secret });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  async createRefreshSession(params: {
    userId: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<{ refreshToken: string; expiresAt: Date }> {
    const rawToken = this.generateRandomToken();
    const tokenHash = this.hashToken(rawToken);

    // Default 7 days
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshSession.create({
      data: {
        userId: params.userId,
        tokenHash,
        expiresAt,
        userAgent: params.userAgent,
        ipAddress: params.ipAddress,
        isRevoked: false,
      },
    });

    return { refreshToken: rawToken, expiresAt };
  }

  async rotateRefreshToken(params: {
    rawToken: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<{ userId: string; newRefreshToken: string; expiresAt: Date }> {
    const tokenHash = this.hashToken(params.rawToken);

    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh session');
    }

    // Refresh token reuse / replay detection with concurrency grace period
    if (session.isRevoked || session.replacedByTokenHash) {
      if (session.replacedByTokenHash) {
        const replacement = await this.prisma.refreshSession.findUnique({
          where: { tokenHash: session.replacedByTokenHash },
          include: { user: true },
        });

        const GRACE_PERIOD_MS = 30 * 1000; // 30-second concurrency window
        const isWithinGracePeriod =
          replacement &&
          Date.now() - replacement.createdAt.getTime() <= GRACE_PERIOD_MS;

        if (
          isWithinGracePeriod &&
          !replacement.isRevoked &&
          new Date() <= replacement.expiresAt &&
          replacement.user.isActive
        ) {
          this.logger.log(
            `Concurrent token refresh within grace period for user ${session.userId}. Issuing a valid session safely.`,
          );

          const concurrentRawToken = this.generateRandomToken();
          const concurrentTokenHash = this.hashToken(concurrentRawToken);
          const concurrentExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

          await this.prisma.refreshSession.create({
            data: {
              userId: session.userId,
              tokenHash: concurrentTokenHash,
              expiresAt: concurrentExpiresAt,
              userAgent: params.userAgent || session.userAgent,
              ipAddress: params.ipAddress || session.ipAddress,
              isRevoked: false,
            },
          });

          return {
            userId: session.userId,
            newRefreshToken: concurrentRawToken,
            expiresAt: concurrentExpiresAt,
          };
        }
      }

      this.logger.warn(
        `Security Alert: Refresh token replay detected for user ${session.userId}. Revoking all sessions.`,
      );
      await this.revokeAllUserSessions(session.userId);
      throw new UnauthorizedException(
        'Suspicious refresh token activity detected. All active sessions have been terminated.',
      );
    }

    // Check expiration
    if (new Date() > session.expiresAt) {
      await this.prisma.refreshSession.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('Refresh token has expired');
    }

    // Check if user is active
    if (!session.user.isActive) {
      await this.revokeAllUserSessions(session.userId);
      throw new UnauthorizedException('Account has been deactivated');
    }

    // Generate new rotated token
    const newRawToken = this.generateRandomToken();
    const newTokenHash = this.hashToken(newRawToken);
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Concurrency-safe atomic transaction: rotate old session only if not already rotated
    const rotationResult = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.refreshSession.updateMany({
        where: {
          id: session.id,
          isRevoked: false,
          replacedByTokenHash: null,
        },
        data: {
          isRevoked: true,
          replacedByTokenHash: newTokenHash,
        },
      });

      if (updateResult.count === 0) {
        return { raceDetected: true };
      }

      await tx.refreshSession.create({
        data: {
          userId: session.userId,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
          userAgent: params.userAgent || session.userAgent,
          ipAddress: params.ipAddress || session.ipAddress,
          isRevoked: false,
        },
      });

      return { raceDetected: false };
    });

    if (rotationResult.raceDetected) {
      // Concurrency race: check if the session was just rotated within the grace period
      const refreshed = await this.prisma.refreshSession.findUnique({
        where: { id: session.id },
      });

      if (refreshed?.replacedByTokenHash) {
        const replacement = await this.prisma.refreshSession.findUnique({
          where: { tokenHash: refreshed.replacedByTokenHash },
          include: { user: true },
        });

        const GRACE_PERIOD_MS = 30 * 1000;
        if (
          replacement &&
          Date.now() - replacement.createdAt.getTime() <= GRACE_PERIOD_MS &&
          !replacement.isRevoked &&
          new Date() <= replacement.expiresAt &&
          replacement.user.isActive
        ) {
          const raceRawToken = this.generateRandomToken();
          const raceTokenHash = this.hashToken(raceRawToken);
          const raceExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

          await this.prisma.refreshSession.create({
            data: {
              userId: session.userId,
              tokenHash: raceTokenHash,
              expiresAt: raceExpiresAt,
              userAgent: params.userAgent || session.userAgent,
              ipAddress: params.ipAddress || session.ipAddress,
              isRevoked: false,
            },
          });

          return {
            userId: session.userId,
            newRefreshToken: raceRawToken,
            expiresAt: raceExpiresAt,
          };
        }
      }

      this.logger.warn(
        `Security Alert: Refresh token rotation race or replay detected for user ${session.userId}. Revoking all sessions.`,
      );
      await this.revokeAllUserSessions(session.userId);
      throw new UnauthorizedException(
        'Suspicious refresh token activity detected. All active sessions have been terminated.',
      );
    }

    return {
      userId: session.userId,
      newRefreshToken: newRawToken,
      expiresAt: newExpiresAt,
    };
  }

  async revokeSession(rawToken: string): Promise<void> {
    const tokenHash = this.hashToken(rawToken);
    await this.prisma.refreshSession.updateMany({
      where: { tokenHash },
      data: { isRevoked: true },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }
}

