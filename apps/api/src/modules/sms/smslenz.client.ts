import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SendSmsRequest, SendSmsResult } from './sms.types';
import {
  readSmslenzApiKey,
  readSmslenzBaseUrl,
  readSmslenzSenderId,
  readSmslenzTimeouts,
  readSmslenzUserId,
  readSmsProvider,
} from './sms.config';

interface SmslenzApiResponse {
  success?: boolean;
  message?: string;
}

@Injectable()
export class SmslenzClient implements OnModuleInit {
  private readonly logger = new Logger(SmslenzClient.name);

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const provider = readSmsProvider(this.config);
    const configured = this.isConfigured();
    const senderId = readSmslenzSenderId(this.config);
    this.logger.log(
      `SMSlenz client: provider=${provider}, configured=${configured}, sender=${senderId}`,
    );
    if (configured && (senderId.includes(' ') || !/^[A-Za-z0-9_.-]+$/.test(senderId))) {
      this.logger.error(
        `SMSLENZ_SENDER_ID "${senderId}" is invalid — SMSlenz requires an approved ID without spaces (e.g. DARTCODES or SMSlenzDEMO). Invoice SMS will fail until this is corrected.`,
      );
    }
  }

  isConfigured(): boolean {
    if (readSmsProvider(this.config) !== 'smslenz') return false;
    return Boolean(readSmslenzUserId(this.config) && readSmslenzApiKey(this.config));
  }

  async send(request: SendSmsRequest): Promise<SendSmsResult> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: 'none',
        skipped: true,
        skipReason: 'SMSlenz is not configured (missing provider or credentials)',
      };
    }

    const baseUrl = readSmslenzBaseUrl(this.config);
    const url = `${baseUrl}/api/send-sms`;
    const { connectionTimeoutMs, readTimeoutMs } = readSmslenzTimeouts(this.config);

    const body = {
      user_id: readSmslenzUserId(this.config),
      api_key: readSmslenzApiKey(this.config),
      sender_id: readSmslenzSenderId(this.config),
      contact: request.contact,
      message: request.message.slice(0, 1500),
      ...(request.contactName ? { contact_name: request.contactName.slice(0, 255) } : {}),
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), readTimeoutMs);

    try {
      const connectTimer = setTimeout(() => controller.abort(), connectionTimeoutMs);
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(connectTimer);

      let payload = (await response.json().catch(() => ({}))) as SmslenzApiResponse;
      let ok = response.ok && payload.success === true;

      // Some accounts expect form POST — retry once if JSON is rejected
      if (!ok && response.status >= 400 && response.status < 500) {
        const formRes = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: new URLSearchParams({
            user_id: body.user_id as string,
            api_key: body.api_key as string,
            sender_id: body.sender_id as string,
            contact: body.contact,
            message: body.message,
            ...(body.contact_name ? { contact_name: body.contact_name as string } : {}),
          }).toString(),
          signal: controller.signal,
        });
        payload = (await formRes.json().catch(() => payload)) as SmslenzApiResponse;
        ok = formRes.ok && payload.success === true;
        if (!ok) {
          this.logger.warn(
            `SMSlenz send failed (${formRes.status}): ${payload.message || 'unknown error'}`,
          );
          return {
            ok: false,
            provider: 'smslenz',
            providerMessage: payload.message || `HTTP ${formRes.status}`,
          };
        }
      } else if (!ok) {
        this.logger.warn(
          `SMSlenz send failed (${response.status}): ${payload.message || 'unknown error'}`,
        );
        return {
          ok: false,
          provider: 'smslenz',
          providerMessage: payload.message || `HTTP ${response.status}`,
        };
      }

      return {
        ok: true,
        provider: 'smslenz',
        providerMessage: payload.message || 'SMS sent successfully',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`SMSlenz request error: ${msg}`);
      return {
        ok: false,
        provider: 'smslenz',
        providerMessage: msg,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}