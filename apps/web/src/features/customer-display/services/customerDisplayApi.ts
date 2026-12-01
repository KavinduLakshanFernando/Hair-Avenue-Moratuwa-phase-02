import { customAxiosInstance } from '@/lib/axios';

export interface DevicePairingInfo {
  deviceId: string;
  deviceToken: string;
  counterId: string;
  counterName: string;
  branchId: string;
}

export interface IdentifyCustomerResponse {
  outcome: 'found' | 'not_found';
  message: string;
}

export interface RegisterCustomerResponse {
  outcome: 'registered';
  message: string;
}

export interface CustomerDisplaySseCustomerEvent {
  id: string;
  eventType: 'CUSTOMER_IDENTIFIED' | 'CUSTOMER_REGISTERED';
  customer: {
    id: string;
    customerCode: string;
    fullName: string;
    mobileNumber: string;
    normalizedMobileNumber: string;
    gender?: string | null;
    email?: string | null;
    notes?: string | null;
    isActive: boolean;
    hasSharedPhone: boolean;
  };
}

const STORAGE_KEY = 'ha_customer_display_device';

export function getStoredDeviceInfo(): DevicePairingInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DevicePairingInfo) : null;
  } catch {
    return null;
  }
}

export function saveDeviceInfo(info: DevicePairingInfo): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
}

export function clearDeviceInfo(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function deviceHeaders(device: DevicePairingInfo) {
  return {
    'x-device-id': device.deviceId,
    'x-device-token': device.deviceToken,
  };
}

export async function pairDevice(pairingCode: string, deviceLabel?: string): Promise<DevicePairingInfo> {
  const res = await customAxiosInstance<DevicePairingInfo>({
    url: '/api/v1/customer-display/pair',
    method: 'POST',
    data: { pairingCode, deviceLabel },
  });
  return res as DevicePairingInfo;
}

export async function validateStoredDevice(device: DevicePairingInfo): Promise<DevicePairingInfo> {
  const res = await customAxiosInstance<{
    valid: boolean;
    deviceId: string;
    counterId: string;
    counterName: string;
    branchId: string;
  }>({
    url: '/api/v1/customer-display/device/validate',
    method: 'POST',
    headers: deviceHeaders(device),
    data: {},
  });

  return {
    ...device,
    deviceId: res.deviceId,
    counterId: res.counterId,
    counterName: res.counterName,
    branchId: res.branchId,
  };
}

export function isDeviceUnauthorizedError(err: unknown): boolean {
  if (!err || typeof err !== 'object' || !('response' in err)) {
    return false;
  }
  const axiosErr = err as {
    response?: { status?: number; data?: { message?: string | string[] } };
  };
  if (axiosErr.response?.status !== 401) {
    return false;
  }
  const message = axiosErr.response.data?.message;
  const text = Array.isArray(message) ? message.join(' ') : message || '';
  return (
    text.includes('Customer display device unauthorized') ||
    text.includes('Missing device credentials')
  );
}

export async function identifyCustomer(
  device: DevicePairingInfo,
  phoneNumber: string,
  requestId: string,
): Promise<IdentifyCustomerResponse> {
  return customAxiosInstance<IdentifyCustomerResponse>({
    url: '/api/v1/customer-display/identify',
    method: 'POST',
    headers: deviceHeaders(device),
    data: { phoneNumber, requestId },
  });
}

export async function registerCustomerFromDisplay(
  device: DevicePairingInfo,
  payload: {
    phoneNumber: string;
    fullName: string;
    birthDate: string;
    consentAccepted: boolean;
    requestId: string;
  },
): Promise<RegisterCustomerResponse> {
  return customAxiosInstance<RegisterCustomerResponse>({
    url: '/api/v1/customer-display/register',
    method: 'POST',
    headers: deviceHeaders(device),
    data: payload,
  });
}

export async function generatePairingCode(counterId: string, counterName: string) {
  return customAxiosInstance<{ pairingCode: string }>({
    url: '/api/v1/customer-display/pair-code',
    method: 'POST',
    data: { counterId, counterName, branchId: 'MAIN' },
  });
}

export async function getCounterDisplayStatus(counterId: string) {
  return customAxiosInstance<{
    isPaired: boolean;
  }>({
    url: `/api/v1/customer-display/counter/${counterId}/status`,
    method: 'GET',
  });
}

export function getFriendlyApiError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const axiosErr = err as {
      response?: { data?: { message?: string | string[]; error?: string } };
    };
    const message = axiosErr.response?.data?.message;
    if (Array.isArray(message)) return sanitizeUserMessage(message[0] || fallback);
    if (typeof message === 'string') return sanitizeUserMessage(message);
    if (typeof axiosErr.response?.data?.error === 'string') {
      return sanitizeUserMessage(axiosErr.response.data.error);
    }
  }
  if (err instanceof Error && err.message) return sanitizeUserMessage(err.message);
  return fallback;
}

function sanitizeUserMessage(message: string): string {
  if (message.includes('prisma.') || message.includes('Invalid `')) {
    return 'Service temporarily unavailable. Please try again or speak with salon staff.';
  }
  if (message.length > 160) {
    return 'Something went wrong. Please try again.';
  }
  return message;
}