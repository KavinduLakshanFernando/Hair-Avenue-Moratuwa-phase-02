/**
 * Provider-neutral card terminal integration surface.
 * Mode B (ECR/SDK) is not registered until an official vendor adapter exists.
 */
export type TerminalPaymentAttemptStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'UNKNOWN';

export interface TerminalPaymentRequest {
  paymentId: string;
  cardTerminalId: string;
  amount: string;
  currency: string;
  idempotencyKey: string;
}

export interface TerminalPaymentResult {
  status: TerminalPaymentAttemptStatus;
  providerReference?: string;
  authCode?: string;
  cardLast4?: string;
  rawMessage?: string;
}

export interface TerminalIntegrationProvider {
  readonly mode: 'MANUAL' | 'INTEGRATED';
  initiatePayment(request: TerminalPaymentRequest): Promise<TerminalPaymentResult>;
  queryPaymentStatus?(providerReference: string): Promise<TerminalPaymentResult>;
}