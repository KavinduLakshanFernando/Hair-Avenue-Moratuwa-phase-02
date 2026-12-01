import { Injectable } from '@nestjs/common';
import type {
  TerminalIntegrationProvider,
  TerminalPaymentRequest,
  TerminalPaymentResult,
} from './terminal-integration.types';

/**
 * Default operator-driven workflow: physical machine + slip attestation in confirmCardPayment.
 * Does not send network commands to hardware.
 */
@Injectable()
export class ManualCardTerminalProvider implements TerminalIntegrationProvider {
  readonly mode = 'MANUAL' as const;

  async initiatePayment(_request: TerminalPaymentRequest): Promise<TerminalPaymentResult> {
    return {
      status: 'PENDING',
      rawMessage: 'Awaiting physical terminal approval and cashier confirmation.',
    };
  }
}