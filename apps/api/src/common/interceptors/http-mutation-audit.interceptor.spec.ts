import { buildMutationAuditAction, normalizeAuditPath } from './http-mutation-audit.interceptor';

describe('HttpMutationAuditInterceptor helpers', () => {
  it('normalizes API prefix and UUID path params', () => {
    expect(
      normalizeAuditPath('/api/v1/invoices/550e8400-e29b-41d4-a716-446655440000/lines'),
    ).toBe('/invoices/:id/lines');
  });

  it('builds stable action codes from method and path', () => {
    expect(buildMutationAuditAction('POST', '/cash-drawer/open')).toBe('API_POST_CASH_DRAWER_OPEN');
    expect(buildMutationAuditAction('PATCH', '/expenses/categories/:id')).toBe(
      'API_PATCH_EXPENSES_CATEGORIES__ID',
    );
  });
});