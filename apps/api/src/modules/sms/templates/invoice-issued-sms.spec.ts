import { buildInvoiceIssuedSmsMessage } from './invoice-issued-sms';

describe('buildInvoiceIssuedSmsMessage', () => {
  it('includes invoice number and formatted total', () => {
    const msg = buildInvoiceIssuedSmsMessage({
      invoiceNumber: 'INV-00042',
      totalAmount: '5000',
      paymentStatus: 'UNPAID',
      customerName: 'Kamal',
    });
    expect(msg).toContain('INV-00042');
    expect(msg).toContain('5,000.00');
    expect(msg).toContain('Hi Kamal');
  });

  it('includes e-bill URL when provided', () => {
    const msg = buildInvoiceIssuedSmsMessage({
      invoiceNumber: 'INV-00001',
      totalAmount: '1000',
      paymentStatus: 'UNPAID',
      eBillUrl: 'https://salon.example/e-bill/uuid',
    });
    expect(msg).toContain('https://salon.example/e-bill/uuid');
  });
});