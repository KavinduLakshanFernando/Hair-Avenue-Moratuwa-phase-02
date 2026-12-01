import type { ConfigService } from '@nestjs/config';

/** Read SMS settings from flat env (ConfigModule) with nested configuration() fallback. */
export function readSmsProvider(config: ConfigService): string {
  return (
    config.get<string>('SMS_PROVIDER') ||
    config.get<string>('sms.provider') ||
    'none'
  )
    .trim()
    .toLowerCase();
}

export function readSmslenzUserId(config: ConfigService): string {
  return (
    config.get<string>('SMSLENZ_USER_ID') ||
    config.get<string>('sms.smslenz.userId') ||
    ''
  ).trim();
}

export function readSmslenzApiKey(config: ConfigService): string {
  return (
    config.get<string>('SMSLENZ_API_KEY') ||
    config.get<string>('sms.smslenz.apiKey') ||
    ''
  ).trim();
}

export function readSmslenzBaseUrl(config: ConfigService): string {
  return (
    config.get<string>('SMSLENZ_BASE_URL') ||
    config.get<string>('sms.smslenz.baseUrl') ||
    'https://smslenz.lk'
  )
    .trim()
    .replace(/\/$/, '');
}

export function readSmslenzSenderId(config: ConfigService): string {
  return (
    config.get<string>('SMSLENZ_SENDER_ID') ||
    config.get<string>('sms.smslenz.senderId') ||
    'DARTCODES'
  ).trim();
}

export function readSmslenzTimeouts(config: ConfigService): {
  connectionTimeoutMs: number;
  readTimeoutMs: number;
} {
  const connectionRaw =
    config.get<string>('SMSLENZ_CONNECTION_TIMEOUT_MS') ??
    config.get<number>('sms.smslenz.connectionTimeoutMs');
  const readRaw =
    config.get<string>('SMSLENZ_READ_TIMEOUT_MS') ?? config.get<number>('sms.smslenz.readTimeoutMs');
  return {
    connectionTimeoutMs: Number(connectionRaw ?? 30_000),
    readTimeoutMs: Number(readRaw ?? 30_000),
  };
}

/** Public web app origin used in SMS e-bill links (must be reachable on customer phones). */
export function readFrontendPublicUrl(config: ConfigService): string {
  return (
    config.get<string>('FRONTEND_URL') ||
    config.get<string>('frontendUrl') ||
    config.get<string>('CORS_ORIGIN') ||
    'http://localhost:5173'
  )
    .trim()
    .replace(/\/$/, '');
}

export function isInvoiceIssuedSmsEnabled(config: ConfigService): boolean {
  const env = config.get<string>('SMS_INVOICE_ISSUED_ENABLED');
  if (env === 'false' || env === '0') return false;
  if (env === 'true' || env === '1') return true;
  const nested = config.get<boolean | string>('sms.invoiceIssuedEnabled');
  if (nested === false || nested === 'false') return false;
  return true;
}