import { describe, it, expect } from 'vitest';

describe('customerDisplaySse parser contract', () => {
  it('parses combined SSE event block fields', () => {
    const block = 'event: customer\ndata: {"id":"1","eventType":"CUSTOMER_IDENTIFIED"}\n\n';
    const lines = block.trim().split('\n');
    const eventLine = lines.find((l) => l.startsWith('event:'));
    const dataLine = lines.find((l) => l.startsWith('data:'));
    expect(eventLine?.slice(6).trim()).toBe('customer');
    const parsed = JSON.parse(dataLine!.slice(5).trim()) as { id: string };
    expect(parsed.id).toBe('1');
  });
});