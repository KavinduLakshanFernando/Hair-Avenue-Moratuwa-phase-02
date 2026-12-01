import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HealthDashboard } from '@/features/health/components/HealthDashboard';
import * as healthApi from '@/generated/api/health/health';

describe('HealthDashboard component', () => {
  it('renders loading state initially', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(healthApi, 'useHealthControllerGetHealth').mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <HealthDashboard />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('renders health details when query succeeds', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(healthApi, 'useHealthControllerGetHealth').mockReturnValue({
      data: {
        success: true,
        timestamp: new Date().toISOString(),
        data: {
          status: 'OK',
          service: 'Hair Avenue Salon Management API',
          environment: 'test',
          uptime: 100,
          timestamp: new Date().toISOString(),
          database: {
            status: 'UP',
            latencyMs: 3,
            message: 'Connected to PostgreSQL database',
          },
        },
      } as any,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <HealthDashboard />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Hair Avenue Salon Management API')).toBeInTheDocument();
    expect(screen.getByText('Connected & Healthy')).toBeInTheDocument();
  });
});
