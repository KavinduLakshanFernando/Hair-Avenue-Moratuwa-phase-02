import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { UnauthorizedPage } from '@/features/auth/pages/UnauthorizedPage';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import * as AuthContextModule from '@/features/auth/context/AuthContext';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';

describe('Authentication & Access Control Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('LoginPage', () => {
    it('renders login form with username and password fields', () => {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshProfile: vi.fn(),
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      expect(screen.getByText('Hair Avanue')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter username or email/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('shows validation errors when submitted with empty fields', async () => {
      const user = userEvent.setup();
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshProfile: vi.fn(),
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/username or email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });
    });

    it('calls login on valid form submission', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.fn().mockResolvedValue(undefined);

      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isLoading: false,
        login: mockLogin,
        logout: vi.fn(),
        refreshProfile: vi.fn(),
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      const usernameInput = screen.getByPlaceholderText(/enter username or email/i);
      const passwordInput = screen.getByPlaceholderText(/enter password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'TestAdmin@2026!');
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith('admin', 'TestAdmin@2026!');
      });
    });
  });

  describe('PermissionGate', () => {
    it('renders children when permission is granted', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      render(
        <PermissionGate permission="users:create">
          <button>Create User</button>
        </PermissionGate>,
      );

      expect(screen.getByText('Create User')).toBeInTheDocument();
    });

    it('renders fallback or nothing when permission is denied', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(false);

      const { rerender } = render(
        <PermissionGate permission="users:create" fallback={<span>Denied</span>}>
          <button>Create User</button>
        </PermissionGate>,
      );

      expect(screen.queryByText('Create User')).not.toBeInTheDocument();
      expect(screen.getByText('Denied')).toBeInTheDocument();

      rerender(
        <PermissionGate permission="users:create">
          <button>Create User</button>
        </PermissionGate>,
      );
      expect(screen.queryByText('Create User')).not.toBeInTheDocument();
      expect(screen.queryByText('Denied')).not.toBeInTheDocument();
    });
  });

  describe('UnauthorizedPage', () => {
    it('renders restricted access notice with return button', () => {
      render(
        <MemoryRouter>
          <UnauthorizedPage />
        </MemoryRouter>,
      );

      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /return to dashboard/i })).toBeInTheDocument();
    });
  });
});
