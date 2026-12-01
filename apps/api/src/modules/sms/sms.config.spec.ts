import { ConfigService } from '@nestjs/config';
import {
  isInvoiceIssuedSmsEnabled,
  readSmslenzApiKey,
  readSmslenzUserId,
  readSmsProvider,
} from './sms.config';

describe('sms.config', () => {
  const config = {
    get: (key: string) => {
      const flat: Record<string, string> = {
        SMS_PROVIDER: 'smslenz',
        SMSLENZ_USER_ID: '1862',
        SMSLENZ_API_KEY: 'test-key',
        SMS_INVOICE_ISSUED_ENABLED: 'true',
      };
      return flat[key];
    },
  } as unknown as ConfigService;

  it('reads flat environment keys', () => {
    expect(readSmsProvider(config)).toBe('smslenz');
    expect(readSmslenzUserId(config)).toBe('1862');
    expect(readSmslenzApiKey(config)).toBe('test-key');
    expect(isInvoiceIssuedSmsEnabled(config)).toBe(true);
  });
});