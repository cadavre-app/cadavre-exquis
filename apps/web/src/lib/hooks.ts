import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { AuthProviders, Me } from '@cadavre/contract';
import { api, isApiError, serverNow } from './api';

/** The signed-in user, or null. */
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<Me>('/api/me');
      } catch (err) {
        if (isApiError(err) && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 60_000,
  });
}

export function useProviders() {
  return useQuery({
    queryKey: ['providers'],
    queryFn: () => api.get<AuthProviders>('/api/auth/providers'),
    staleTime: Infinity,
  });
}

/** Server-corrected "now" that re-renders every `intervalMs`. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
