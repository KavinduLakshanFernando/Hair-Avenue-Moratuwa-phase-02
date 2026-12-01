import { describe, it, expect } from 'vitest';
import { validateCustomerPhoneInput, createClientRequestId } from '@/features/customer-display/services/phoneValidation';

describe('phoneValidation', () => {
  it('accepts valid Sri Lankan mobile numbers', () => {
    expect(validateCustomerPhoneInput('0771234567').valid).toBe(true);
  });

  it('rejects invalid numbers', () => {
    expect(validateCustomerPhoneInput('081').valid).toBe(false);
  });

  it('creates unique client request ids', () => {
    expect(createClientRequestId()).not.toBe(createClientRequestId());
  });
});