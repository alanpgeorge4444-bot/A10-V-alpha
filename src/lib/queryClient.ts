import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000, // 30 seconds default stale age
      refetchOnWindowFocus: false, // Prevent redundant background updates
      retry: 1, // Limit retries on connection failures
    },
  },
});
