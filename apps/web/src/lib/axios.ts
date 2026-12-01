import Axios, { AxiosRequestConfig, AxiosError } from 'axios';
import { invalidateByMutationUrl } from './cacheInvalidation';

// Window runtime environment definition for dynamic container env injection
declare global {
  interface Window {
    __ENV__?: {
      VITE_API_URL?: string;
    };
  }
}

const runtimeApiUrl =
  typeof window !== 'undefined' && window.__ENV__?.VITE_API_URL
    ? window.__ENV__.VITE_API_URL
    : import.meta.env.VITE_API_URL || 'http://localhost:4000';

export const API_BASE_URL = runtimeApiUrl.replace(/\/api\/v1\/?$/, '');

export const AXIOS_INSTANCE = Axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
  withCredentials: true,
});

// Single-flight refresh token coordination
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

// Clean token management
export const clearStoredAuthToken = (): void => {
  localStorage.removeItem('hair_avenue_token');
  delete AXIOS_INSTANCE.defaults.headers.common['Authorization'];
};

export const setStoredAuthToken = (token: string): void => {
  localStorage.setItem('hair_avenue_token', token);
  AXIOS_INSTANCE.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

/**
 * Executes a single-flight token renewal.
 * If multiple requests trigger this concurrently, they all await the exact same promise.
 */
export const executeSingleFlightTokenRefresh = async (): Promise<string | null> => {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      // Use raw Axios directly to avoid hitting the response interceptor recursively
      const response = await Axios.post(
        `${API_BASE_URL}/api/v1/auth/refresh`,
        {},
        {
          headers: { 'Content-Type': 'application/json' },
          withCredentials: true,
          timeout: 10000,
        },
      );

      const resData = response.data;
      const payload =
        resData && typeof resData === 'object' && resData.success === true && resData.data
          ? resData.data
          : resData;

      const newAccessToken = payload?.accessToken;
      if (newAccessToken) {
        setStoredAuthToken(newAccessToken);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('hair_avenue_auth_refreshed', {
              detail: { accessToken: newAccessToken, user: payload?.user },
            }),
          );
        }
        return newAccessToken;
      }
      return null;
    } catch (err: any) {
      // Only clear credentials if the server definitively rejects the refresh token (401/403)
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        clearStoredAuthToken();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('hair_avenue_auth_expired'));
        }
      }
      // Do not clear tokens on temporary network errors or 500s
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

AXIOS_INSTANCE.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('hair_avenue_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

AXIOS_INSTANCE.interceptors.response.use(
  (response) => {
    // Automatic cache invalidation for successful mutating calls
    if (response.config?.method && response.config?.url) {
      invalidateByMutationUrl(response.config.url, response.config.method);
    }

    // Unwrap NestJS TransformInterceptor envelope { success: true, data: ... }
    if (
      response.data &&
      typeof response.data === 'object' &&
      response.data.success === true &&
      'data' in response.data
    ) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & {
      _retry?: boolean;
      _skipAuthRefresh?: boolean;
    };

    if (!originalRequest || originalRequest._skipAuthRefresh) {
      return Promise.reject(error);
    }

    const url = originalRequest.url || '';
    const status = error.response?.status;

    // Do NOT attempt token refresh for login endpoint
    if (url.includes('/auth/login')) {
      return Promise.reject(error);
    }

    // If the refresh endpoint itself failed with 401/403, credentials are dead
    if (url.includes('/auth/refresh')) {
      clearStoredAuthToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hair_avenue_auth_expired'));
      }
      return Promise.reject(error);
    }

    // 403 Forbidden is a permission error: NEVER log out or clear session!
    if (status === 403) {
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized: access token expired in background
    if (status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const newAccessToken = await executeSingleFlightTokenRefresh();
      if (newAccessToken) {
        if (!originalRequest.headers) {
          originalRequest.headers = {};
        }
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return AXIOS_INSTANCE(originalRequest);
      }

      // Refresh failed after a definitive 401 — end session to avoid repeated token errors in logs.
      if (!localStorage.getItem('hair_avenue_token') && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hair_avenue_auth_expired'));
      }
    }

    return Promise.reject(error);
  },
);

export const customAxiosInstance = <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig,
): Promise<T> => {
  const source = Axios.CancelToken.source();
  const promise = AXIOS_INSTANCE({
    ...config,
    ...options,
    cancelToken: source.token,
  }).then(({ data }) => {
    // Defense-in-depth: unwrap if data is still in envelope
    if (
      data &&
      typeof data === 'object' &&
      (data as Record<string, unknown>).success === true &&
      'data' in (data as Record<string, unknown>)
    ) {
      return (data as Record<string, unknown>).data as T;
    }
    return data as T;
  });

  // @ts-expect-error cancel token attached for aborting queries
  promise.cancel = () => {
    source.cancel('Query was cancelled');
  };

  return promise;
};

export default customAxiosInstance;
