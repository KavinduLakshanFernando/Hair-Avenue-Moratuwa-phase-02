import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface CustomerDisplaySsePayload {
  id: string;
  eventType: 'CUSTOMER_IDENTIFIED' | 'CUSTOMER_REGISTERED';
  customer: Record<string, unknown>;
}

@Injectable()
export class CustomerDisplaySseHub {
  private readonly streams = new Map<string, Subject<CustomerDisplaySsePayload>>();

  private key(branchId: string, counterId: string): string {
    return `${branchId}:${counterId}`;
  }

  push(branchId: string, counterId: string, payload: CustomerDisplaySsePayload): void {
    const key = this.key(branchId, counterId);
    if (!this.streams.has(key)) {
      this.streams.set(key, new Subject());
    }
    this.streams.get(key)!.next(payload);
  }

  subscribe(
    branchId: string,
    counterId: string,
    onPayload: (payload: CustomerDisplaySsePayload) => void,
  ): () => void {
    const key = this.key(branchId, counterId);
    if (!this.streams.has(key)) {
      this.streams.set(key, new Subject());
    }
    const subject = this.streams.get(key)!;
    const subscription = subject.subscribe(onPayload);
    return () => subscription.unsubscribe();
  }
}