import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizePhoneNumber } from '@/modules/customers/utils/phone-normalizer';
import type { InvoiceResponseDto } from '@/modules/invoices/dto/invoice-response.dto';
import { SmslenzClient } from './smslenz.client';
import type { SendSmsResult } from './sms.types';
import { buildInvoiceIssuedSmsMessage } from './templates/invoice-issued-sms';
import { isInvoiceIssuedSmsEnabled, readFrontendPublicUrl } from './sms.config';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly smslenz: SmslenzClient,
    private readonly config: ConfigService,
  ) {}

  isInvoiceSmsEnabled(): boolean {
    return isInvoiceIssuedSmsEnabled(this.config) && this.smslenz.isConfigured();
  }

  describeSkipReason(): string {
    if (!isInvoiceIssuedSmsEnabled(this.config)) return 'SMS_INVOICE_ISSUED_ENABLED is false';
    if (!this.smslenz.isConfigured()) return 'SMS_PROVIDER or SMSlenz credentials missing';
    return '';
  }

  async sendInvoiceIssuedNotification(invoice: InvoiceResponseDto): Promise<SendSmsResult> {
    if (!this.isInvoiceSmsEnabled()) {
      return {
        ok: false,
        provider: 'none',
        skipped: true,
        skipReason: this.describeSkipReason() || 'Invoice SMS disabled or SMS provider not configured',
      };
    }

    const mobile = invoice.customerMobile?.trim();
    if (!mobile) {
      return {
        ok: false,
        provider: 'smslenz',
        skipped: true,
        skipReason: 'No customer mobile on invoice',
      };
    }

    const normalized = normalizePhoneNumber(mobile);
    if (!normalized.isValid || !normalized.normalized) {
      return {
        ok: false,
        provider: 'smslenz',
        skipped: true,
        skipReason: normalized.errorMessage || 'Invalid customer mobile',
      };
    }

    const eBillUrl = `${readFrontendPublicUrl(this.config)}/e-bill/${invoice.id}`;

    const message = buildInvoiceIssuedSmsMessage({
      invoiceNumber: invoice.invoiceNumber,
      totalAmount: invoice.totalAmount,
      paymentStatus: invoice.paymentStatus,
      customerName: invoice.customerName,
      eBillUrl,
    });

    return this.smslenz.send({
      contact: normalized.normalized,
      message,
      contactName: invoice.customerName || undefined,
    });
  }

  /** Fire-and-forget wrapper — never throws to billing callers */
  notifyInvoiceIssuedAsync(invoice: InvoiceResponseDto, onComplete?: (result: SendSmsResult) => void): void {
    void this.sendInvoiceIssuedNotification(invoice)
      .then((result) => {
        if (result.skipped) {
          this.logger.warn(`Invoice SMS skipped (${invoice.invoiceNumber}): ${result.skipReason}`);
        } else if (result.ok) {
          this.logger.log(`Invoice SMS sent for ${invoice.invoiceNumber}`);
        } else {
          this.logger.warn(
            `Invoice SMS failed for ${invoice.invoiceNumber}: ${result.providerMessage || 'unknown'}`,
          );
        }
        onComplete?.(result);
      })
      .catch((err) => {
        this.logger.error(`Invoice SMS unexpected error for ${invoice.invoiceNumber}`, err);
      });
  }
}