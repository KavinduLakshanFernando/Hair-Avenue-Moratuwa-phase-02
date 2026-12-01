import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(() => {
    service = new PasswordService();
  });

  it('should hash a password using Argon2id', async () => {
    const raw = 'SecurePassword@2026!';
    const hash = await service.hash(raw);

    expect(hash).toBeDefined();
    expect(hash).toContain('$argon2id$');
  });

  it('should verify a correct password against hash', async () => {
    const raw = 'SecurePassword@2026!';
    const hash = await service.hash(raw);

    const isValid = await service.verify(hash, raw);
    expect(isValid).toBe(true);
  });

  it('should reject an incorrect password', async () => {
    const raw = 'SecurePassword@2026!';
    const hash = await service.hash(raw);

    const isValid = await service.verify(hash, 'WrongPassword123!');
    expect(isValid).toBe(false);
  });

  it('should enforce password strength rules', () => {
    expect(service.validatePasswordStrength('short').isValid).toBe(false);
    expect(service.validatePasswordStrength('alllowercase1!').isValid).toBe(false);
    expect(service.validatePasswordStrength('ALLUPPERCASE1!').isValid).toBe(false);
    expect(service.validatePasswordStrength('NoNumbersHere!').isValid).toBe(false);
    expect(service.validatePasswordStrength('ValidPassword@2026').isValid).toBe(true);
  });
});

