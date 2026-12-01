import { describe, it, expect } from 'vitest';
import { prefillQuickCustomerFromLookupQuery } from '@/features/customers/utils/customerLookupQueryPrefill';

describe('prefillQuickCustomerFromLookupQuery', () => {
  it('prefills mobile when query is numeric', () => {
    expect(prefillQuickCustomerFromLookupQuery('0771234567')).toEqual({
      fullName: '',
      mobileNumber: '0771234567',
    });
    expect(prefillQuickCustomerFromLookupQuery('71324437')).toEqual({
      fullName: '',
      mobileNumber: '71324437',
    });
  });

  it('prefills name when query contains letters', () => {
    expect(prefillQuickCustomerFromLookupQuery('Kavindu Perera')).toEqual({
      fullName: 'Kavindu Perera',
      mobileNumber: '',
    });
  });
});