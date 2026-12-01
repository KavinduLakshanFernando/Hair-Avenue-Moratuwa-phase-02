import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmsService } from './sms.service';
import { SmslenzClient } from './smslenz.client';
import type { InvoiceResponseDto } from '@/modules/invoices/dto/invoice-response.dto';

describe('SmsService', () => {
  let service: SmsService;
  let smslenz: jest.Mocked<Pick<SmslenzClient, 'isConfigured' | 'send'>>;

  const sampleInvoice = {
    id: 'inv-1',
    invoiceNumber: 'INV-00001',
    customerName: 'Nimal',
    customerMobile: '0771234567',
    totalAmount: '2500.00',
    paymentStatus: 'UNPAID',
    status: 'ISSUED',
  } as InvoiceResponseDto;

  beforeEach(async () => {
    smslenz = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue({ ok: true, provider: 'smslenz' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        { provide: SmslenzClient, useValue: smslenz },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'sms.invoiceIssuedEnabled') return true;
              return undefined;
            },
          },
        },
      ],
    }).compile();

    service = module.get(SmsService);
  });

  it('sends invoice SMS to normalized Sri Lankan mobile', async () => {
    const res = await service.sendInvoiceIssuedNotification(sampleInvoice);
    expect(res.ok).toBe(true);
    expect(smslenz.send).toHaveBeenCalledWith(
      expect.objectContaining({
        contact: '+94771234567',
        message: expect.stringContaining('INV-00001'),
        contactName: 'Nimal',
      }),
    );
  });

  it('skips when customer has no mobile', async () => {
    const res = await service.sendInvoiceIssuedNotification({
      ...sampleInvoice,
      customerMobile: null,
    } as InvoiceResponseDto);
    expect(res.skipped).toBe(true);
    expect(smslenz.send).not.toHaveBeenCalled();
  });
});