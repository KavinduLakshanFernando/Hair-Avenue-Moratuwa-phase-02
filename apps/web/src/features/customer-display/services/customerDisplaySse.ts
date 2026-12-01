import { API_BASE_URL } from '@/lib/axios';
import type { CustomerDisplaySseCustomerEvent } from './customerDisplayApi';

export function connectCustomerDisplaySse(options: {
  counterId: string;
  branchId: string;
  accessToken: string;
  onCustomer: (event: CustomerDisplaySseCustomerEvent) => void;
  onReady?: () => void;
  onError?: (err: Error) => void;
  signal: AbortSignal;
}): void {
  const url = `${API_BASE_URL}/api/v1/customer-display/counter/${encodeURIComponent(options.counterId)}/events/stream?branchId=${encodeURIComponent(options.branchId)}`;

  void (async () => {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${options.accessToken}`,
          Accept: 'text/event-stream',
        },
        credentials: 'include',
        signal: options.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`SSE connection failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';
      let dataLines: string[] = [];

      const flushEvent = () => {
        if (dataLines.length === 0) return;
        const raw = dataLines.join('\n');
        dataLines = [];

        if (currentEvent === 'ready') {
          options.onReady?.();
          currentEvent = 'message';
          return;
        }

        if (currentEvent === 'customer') {
          try {
            const parsed = JSON.parse(raw) as CustomerDisplaySseCustomerEvent;
            options.onCustomer(parsed);
          } catch {
            // Ignore malformed frames.
          }
        }
        currentEvent = 'message';
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            flushEvent();
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
            continue;
          }
          if (line.trim() === '') {
            flushEvent();
          }
        }
      }

      flushEvent();
    } catch (err) {
      if (options.signal.aborted) return;
      const error = err instanceof Error ? err : new Error('SSE connection failed');
      options.onError?.(error);
    }
  })();
}