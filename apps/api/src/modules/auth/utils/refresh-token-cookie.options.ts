import { ConfigService } from '@nestjs/config';

export type RefreshCookieSameSite = 'lax' | 'strict' | 'none';

export function buildRefreshTokenCookieOptions(configService: ConfigService): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: RefreshCookieSameSite;
  maxAge: number;
  path: string;
} {
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const sameSite = configService.get<RefreshCookieSameSite>(
    'REFRESH_COOKIE_SAME_SITE',
    'lax',
  );
  const isProduction = nodeEnv === 'production';

  return {
    httpOnly: true,
    // SameSite=None requires Secure; enforce in production and for explicit none.
    secure: isProduction || sameSite === 'none',
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  };
}