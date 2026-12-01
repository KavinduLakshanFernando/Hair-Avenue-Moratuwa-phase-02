export type SmsProviderId = 'smslenz' | 'none';

export interface SendSmsRequest {
  contact: string;
  message: string;
  contactName?: string;
}

export interface SendSmsResult {
  ok: boolean;
  provider: SmsProviderId;
  providerMessage?: string;
  skipped?: boolean;
  skipReason?: string;
}