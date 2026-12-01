// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Axios from 'axios';
import {
  AXIOS_INSTANCE,
  executeSingleFlightTokenRefresh,
  clearStoredAuthToken,
  setStoredAuthToken,
} from './axios';

describe('Axios Authentication & Single-Flight Refresh Interceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    delete AXIOS_INSTANCE.defaults.headers.common['Authorization'];
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    delete AXIOS_INSTANCE.defaults.headers.common['Authorization'];
  });

  it('correctly sets and clears stored auth tokens in localStorage and headers', () => {
    setStoredAuthToken('test-access-token-123');
    expect(localStorage.getItem('hair_avenue_token')).toBe('test-access-token-123');
    expect(AXIOS_INSTANCE.defaults.headers.common['Authorization']).toBe(
      'Bearer test-access-token-123',
    );

    clearStoredAuthToken();
    expect(localStorage.getItem('hair_avenue_token')).toBeNull();
    expect(AXIOS_INSTANCE.defaults.headers.common['Authorization']).toBeUndefined();
  });

  it('coordinates multiple concurrent refresh calls into exactly ONE in-flight request', async () => {
    const postSpy = vi.spyOn(Axios, 'post').mockImplementation(async () => {
      // Simulate network latency for refresh
      await new Promise((r) => setTimeout(r, 50));
      return {
        data: {
          success: true,
          data: {
            accessToken: 'new-rotated-token-999',
            user: { id: 'u1', username: 'admin' },
          },
        },
      } as any;
    });

    // Fire 5 concurrent refresh attempts simultaneously
    const results = await Promise.all([
      executeSingleFlightTokenRefresh(),
      executeSingleFlightTokenRefresh(),
      executeSingleFlightTokenRefresh(),
      executeSingleFlightTokenRefresh(),
      executeSingleFlightTokenRefresh(),
    ]);

    // All 5 callers get the exact same refreshed access token
    expect(results).toEqual([
      'new-rotated-token-999',
      'new-rotated-token-999',
      'new-rotated-token-999',
      'new-rotated-token-999',
      'new-rotated-token-999',
    ]);

    // But Axios.post was called ONLY ONCE!
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('hair_avenue_token')).toBe('new-rotated-token-999');
  });

  it('does not clear stored credentials on temporary network errors or 500s', async () => {
    setStoredAuthToken('initial-valid-token');

    vi.spyOn(Axios, 'post').mockRejectedValueOnce(new Error('Network Error'));

    const result = await executeSingleFlightTokenRefresh();
    expect(result).toBeNull();
    // Credential must remain preserved!
    expect(localStorage.getItem('hair_avenue_token')).toBe('initial-valid-token');
  });

  it('clears credentials when server responds with 401 Unauthorized for refresh', async () => {
    setStoredAuthToken('expired-refresh-token');

    const err = new Axios.AxiosError('Unauthorized');
    err.response = { status: 401 } as any;
    vi.spyOn(Axios, 'post').mockRejectedValueOnce(err);

    const expiredEventSpy = vi.fn();
    window.addEventListener('hair_avenue_auth_expired', expiredEventSpy);

    const result = await executeSingleFlightTokenRefresh();
    expect(result).toBeNull();
    expect(localStorage.getItem('hair_avenue_token')).toBeNull();
    expect(expiredEventSpy).toHaveBeenCalled();

    window.removeEventListener('hair_avenue_auth_expired', expiredEventSpy);
  });
});
