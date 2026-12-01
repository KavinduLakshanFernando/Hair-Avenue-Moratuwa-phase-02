import { validateEnv, DEV_FALLBACK_ACCESS, DEV_FALLBACK_REFRESH } from './config.schema';

describe('Environment Security Configuration Schema', () => {
  it('allows fallback development secrets in development mode', () => {
    const config = validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://localhost:5432/test',
    });

    expect(config.NODE_ENV).toBe('development');
    expect(config.JWT_ACCESS_SECRET).toBe(DEV_FALLBACK_ACCESS);
    expect(config.JWT_REFRESH_SECRET).toBe(DEV_FALLBACK_REFRESH);
  });

  it('rejects production startup if JWT_ACCESS_SECRET is using development fallback', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: 'https://app.hairavenue.com',
        JWT_ACCESS_SECRET: DEV_FALLBACK_ACCESS,
        JWT_REFRESH_SECRET: 'a'.repeat(32),
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects production startup if JWT_REFRESH_SECRET is using development fallback', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: 'https://app.hairavenue.com',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: DEV_FALLBACK_REFRESH,
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects production startup if JWT keys are identical', () => {
    const sharedSecret = 'a'.repeat(32);
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: 'https://app.hairavenue.com',
        JWT_ACCESS_SECRET: sharedSecret,
        JWT_REFRESH_SECRET: sharedSecret,
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects production startup if keys are shorter than 32 characters', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: 'https://app.hairavenue.com',
        JWT_ACCESS_SECRET: 'short-key',
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects production startup if CORS_ORIGIN is localhost or wildcard', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: 'http://localhost:5173',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow('Invalid environment configuration');

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
        CORS_ORIGIN: '*',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('accepts valid, distinct, strong secrets and strict CORS in production', () => {
    const validConfig = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://prod-db:5432/hair_avenue',
      CORS_ORIGIN: 'https://admin.hairavenue.com',
      JWT_ACCESS_SECRET: 'custom-prod-access-key-minimum-32-chars-long!',
      JWT_REFRESH_SECRET: 'custom-prod-refresh-key-minimum-32-chars-long!',
    });

    expect(validConfig.NODE_ENV).toBe('production');
    expect(validConfig.JWT_ACCESS_SECRET).toBe('custom-prod-access-key-minimum-32-chars-long!');
    expect(validConfig.JWT_REFRESH_SECRET).toBe('custom-prod-refresh-key-minimum-32-chars-long!');
  });
});

