import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CustomerDisplayPage } from '@/features/customer-display/pages/CustomerDisplayPage';

const mockGetStoredDeviceInfo = vi.fn(() => null);

vi.mock('@/features/customer-display/services/customerDisplayApi', () => ({
  getStoredDeviceInfo: () => mockGetStoredDeviceInfo(),
  saveDeviceInfo: vi.fn(),
  clearDeviceInfo: vi.fn(),
  pairDevice: vi.fn(),
  validateStoredDevice: vi.fn(),
  identifyCustomer: vi.fn(),
  registerCustomerFromDisplay: vi.fn(),
  isDeviceUnauthorizedError: vi.fn(() => false),
  getFriendlyApiError: vi.fn((_, fb: string) => fb),
}));

describe('CustomerDisplayPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows pairing screen when device is not paired', () => {
    render(<CustomerDisplayPage />);
    expect(screen.getByText(/Pair Customer Screen/i)).toBeInTheDocument();
  });

  it('shows always-visible keypad when device is paired', () => {
    mockGetStoredDeviceInfo.mockReturnValueOnce({
      deviceId: 'dev-1',
      deviceToken: 'token',
      counterId: 'MAIN-POS-01',
      counterName: 'Front Desk POS',
      branchId: 'MAIN',
    });
    render(<CustomerDisplayPage />);
    expect(screen.getByRole('heading', { name: /Enter Your Mobile Number/i })).toBeInTheDocument();
  });
});