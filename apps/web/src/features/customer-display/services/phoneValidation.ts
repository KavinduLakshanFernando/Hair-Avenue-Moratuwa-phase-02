export function validateCustomerPhoneInput(raw: string): {
  valid: boolean;
  digits: string;
  error?: string;
} {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9) {
    return { valid: false, digits, error: 'Please enter a valid phone number (e.g. 077 123 4567)' };
  }
  if (digits.length > 12) {
    return { valid: false, digits, error: 'Phone number is too long' };
  }
  if (!digits.startsWith('07') && !digits.startsWith('947')) {
    return { valid: false, digits, error: 'Enter a Sri Lankan mobile number starting with 07' };
  }
  return { valid: true, digits };
}

export function createClientRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}