import { useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { shouldUseCashierTerminalLayout } from '../utils/cashierTerminalLayout';

export function useCashierTerminalLayout(): boolean {
  const { user } = useAuth();
  const location = useLocation();
  return shouldUseCashierTerminalLayout(location.pathname, user?.roles);
}