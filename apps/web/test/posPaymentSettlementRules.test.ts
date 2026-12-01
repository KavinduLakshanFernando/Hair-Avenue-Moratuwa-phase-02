import { describe, expect, it } from 'vitest';
import {
  formatBankPaymentStatusLabel,
  invoiceStatusFromPayment,
  unwrapPaymentResponse,
} from '@/features/pos/utils/posPaymentResponse';
import {
  getTerminalDisplayLabel,
  getBankAccountDisplayLabel,
} from '@/features/pos/components/POSCheckoutPaymentDialog';
import type { PaymentResponseDto, CardTerminalResponseDto, BankAccountResponseDto } from '@/generated/api/model';

describe('POS payment approval rules (helpers)', () => {
  it('unwraps payment DTO from API response', () => {
    const payment = { id: 'pay-1', paymentNumber: 'PAY-00001', method: 'CARD', status: 'CONFIRMED' };
    expect(unwrapPaymentResponse(payment)?.id).toBe('pay-1');
    expect(unwrapPaymentResponse({ data: payment })?.id).toBe('pay-1');
  });

  it('reads invoice PAID status from card confirm receipt', () => {
    const payment = {
      id: 'pay-1',
      paymentNumber: 'PAY-00002',
      receipt: { invoice: { paymentStatus: 'PAID' } },
    } as PaymentResponseDto;
    expect(invoiceStatusFromPayment(payment)).toBe('PAID');
  });

  it('labels bank PENDING as Pending Manager Approval (not generic pending)', () => {
    expect(formatBankPaymentStatusLabel('PENDING')).toBe('Pending Manager Approval');
    expect(formatBankPaymentStatusLabel('CONFIRMED')).toBe('Confirmed');
  });

  it('formats card terminal display label with name, code, provider, and default status', () => {
    const terminal: CardTerminalResponseDto = {
      id: 'term-1',
      terminalCode: 'TERM-GENTS-01',
      terminalName: 'Gents Counter POS Terminal',
      provider: 'Commercial Bank',
      model: 'Verifone V200t' as any,
      serialNumber: 'Test - C' as any,
      tid: 'TID-COMM-001' as any,
      settlementBankAccountId: 'bank-1' as any,
      settlementBankAccount: null as any,
      isActive: true,
      notes: null as any,
      assignedSections: [
        { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
      ],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    // Correctly displays terminalName (terminalCode) — provider and default badge for current section
    const labelWithSection = getTerminalDisplayLabel(terminal, 'sec-gents');
    expect(labelWithSection).toBe(
      'Gents Counter POS Terminal (TERM-GENTS-01) — Commercial Bank [Section Default]',
    );

    // Displays without section default when viewing for a different section
    const labelOtherSection = getTerminalDisplayLabel(terminal, 'sec-ladies');
    expect(labelOtherSection).toBe('Gents Counter POS Terminal (TERM-GENTS-01) — Commercial Bank');
  });

  it('formats bank account display label with alias, bank name, masked digits, and default status', () => {
    const bankAccount: BankAccountResponseDto = {
      id: 'bank-1',
      accountAlias: 'Main Collections Account',
      bankName: 'Commercial Bank',
      accountHolderName: 'Hair Avenue Ltd',
      accountNumberMasked: '****5678',
      branch: 'Moratuwa' as any,
      currency: 'LKR',
      isActive: true,
      notes: null as any,
      assignedSections: [
        { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
      ],
      linkedTerminalCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    const label = getBankAccountDisplayLabel(bankAccount, 'sec-gents');
    expect(label).toBe(
      'Main Collections Account — Commercial Bank (****5678) [Section Default]',
    );
  });
});