import { QueryClient, MutationCache } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { invalidateByMutationUrl } from './cacheInvalidation';

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      return false;
    }
  }
  return failureCount < 1;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 30-second stale time balances snappiness with instant background freshness
      staleTime: 1000 * 30,
      retry: shouldRetryQuery,
      // Refetch on tab focus to sync cashier updates from other terminals seamlessly
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      // If mutation has a key matching a controller or endpoint, trigger domain invalidations
      const mutationKey = mutation.options.mutationKey;
      if (mutationKey && Array.isArray(mutationKey) && typeof mutationKey[0] === 'string') {
        const keyName = mutationKey[0].toLowerCase();
        invalidateByMutationUrl(`/${keyName}`, 'POST');
      }
    },
  }),
});
