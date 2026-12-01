import * as React from 'react';
import { customAxiosInstance, AXIOS_INSTANCE, clearStoredAuthToken, setStoredAuthToken } from '@/lib/axios';
import type { CurrentUserDto, AuthResponseDto } from '@/generated/api/model';

interface AuthContextType {
  user: CurrentUserDto | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<CurrentUserDto>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Pre-seed token and user from localStorage for zero-flicker restoration
  const [accessToken, setAccessToken] = React.useState<string | null>(() => {
    return localStorage.getItem('hair_avenue_token');
  });

  const [user, setUser] = React.useState<CurrentUserDto | null>(() => {
    try {
      const storedUser = localStorage.getItem('hair_avenue_user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = React.useState<boolean>(true);

  const setAuthData = React.useCallback((token: string, userData: CurrentUserDto) => {
    setAccessToken(token);
    setUser(userData);
    setStoredAuthToken(token);
    localStorage.setItem('hair_avenue_user', JSON.stringify(userData));
  }, []);

  const clearAuthData = React.useCallback(() => {
    setAccessToken(null);
    setUser(null);
    clearStoredAuthToken();
    localStorage.removeItem('hair_avenue_user');
  }, []);

  // Listen to background refresh / expiration events & multi-tab storage changes
  React.useEffect(() => {
    const handleAuthRefreshed = (e: Event) => {
      const customEvent = e as CustomEvent<{ accessToken: string; user?: CurrentUserDto }>;
      if (customEvent.detail?.accessToken) {
        setAccessToken(customEvent.detail.accessToken);
        if (customEvent.detail.user) {
          setUser(customEvent.detail.user);
          localStorage.setItem('hair_avenue_user', JSON.stringify(customEvent.detail.user));
        }
      }
    };

    const handleAuthExpired = () => {
      clearAuthData();
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'hair_avenue_token') {
        if (!e.newValue) {
          // Another tab logged out
          clearAuthData();
        } else {
          // Another tab refreshed token
          setAccessToken(e.newValue);
          AXIOS_INSTANCE.defaults.headers.common['Authorization'] = `Bearer ${e.newValue}`;
          const updatedUser = localStorage.getItem('hair_avenue_user');
          if (updatedUser) {
            try {
              setUser(JSON.parse(updatedUser));
            } catch {
              // Ignore parse error
            }
          }
        }
      }
    };

    window.addEventListener('hair_avenue_auth_refreshed', handleAuthRefreshed);
    window.addEventListener('hair_avenue_auth_expired', handleAuthExpired);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('hair_avenue_auth_refreshed', handleAuthRefreshed);
      window.removeEventListener('hair_avenue_auth_expired', handleAuthExpired);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [clearAuthData]);

  // Robust session restoration on mount
  React.useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      const storedToken = localStorage.getItem('hair_avenue_token');

      try {
        if (storedToken) {
          // If we already have a token, verify active session directly via /me.
          // If expired (401), the Axios response interceptor will automatically trigger single-flight refresh!
          const profile = await customAxiosInstance<CurrentUserDto>({
            url: '/api/v1/auth/me',
            method: 'GET',
          });

          if (isMounted && profile && profile.id) {
            const currentToken = localStorage.getItem('hair_avenue_token') || storedToken;
            setAuthData(currentToken, profile);
          }
        } else {
          // No stored token: attempt silent refresh with HttpOnly cookie
          const response = await customAxiosInstance<{ success: boolean; data: AuthResponseDto }>({
            url: '/api/v1/auth/refresh',
            method: 'POST',
          });

          const authPayload = response.data || (response as unknown as AuthResponseDto);
          if (isMounted && authPayload && authPayload.accessToken) {
            setAuthData(authPayload.accessToken, authPayload.user);
          }
        }
      } catch (err: any) {
        // Only clear if definitively unauthorized/forbidden (401/403)
        const status = err?.response?.status;
        // Do not log out on 403 — that is an RBAC denial, not an auth failure.
        if (status === 401 || !storedToken) {
          if (isMounted) {
            clearAuthData();
          }
        }
        // If temporary network error or 500, preserve current state so user isn't logged out
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, [setAuthData, clearAuthData]);

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await customAxiosInstance<{ success: boolean; data: AuthResponseDto }>({
        url: '/api/v1/auth/login',
        method: 'POST',
        data: { username, password },
      });

      const authPayload = response.data || (response as unknown as AuthResponseDto);
      setAuthData(authPayload.accessToken, authPayload.user);
      return authPayload.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await customAxiosInstance({
        url: '/api/v1/auth/logout',
        method: 'POST',
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAuthData();
    }
  };

  const refreshProfile = async () => {
    try {
      const response = await customAxiosInstance<{ success: boolean; data: CurrentUserDto }>({
        url: '/api/v1/auth/me',
        method: 'GET',
      });
      const profile = response.data || (response as unknown as CurrentUserDto);
      if (profile && profile.id) {
        setUser(profile);
        localStorage.setItem('hair_avenue_user', JSON.stringify(profile));
      }
    } catch {
      // Ignored
    }
  };

  const value = React.useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: !!user && !!accessToken,
      isLoading,
      login,
      logout,
      refreshProfile,
    }),
    [user, accessToken, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Invalidate on HMR so child components don't hold stale React context references
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    import.meta.hot?.invalidate();
  });
}

