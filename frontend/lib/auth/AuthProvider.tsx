'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';

import { apiClient } from '@/lib/api-client';
import { clearTokens, getAccess, setTokens, subscribe } from '@/lib/auth/token-store';
import { TokenPair } from '@/lib/types';

type AuthStatus = 'loading' | 'authed' | 'anon';

interface AuthContextValue {
  status: AuthStatus;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();

  // Derive auth state from the token store. useSyncExternalStore renders the
  // server snapshot ('loading') during SSR and hydration, then swaps to the real
  // client value — no localStorage access during render, so no hydration mismatch,
  // and no setState-in-effect. The interceptor's clearTokens() (on a failed refresh)
  // and other tabs both flow through the same subscription.
  const status = useSyncExternalStore<AuthStatus>(
    subscribe,
    () => (getAccess() ? 'authed' : 'anon'),
    () => 'loading',
  );

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await apiClient.post<TokenPair>('/auth/token/', {
        username,
        password,
      });
      setTokens(response.data.access, response.data.refresh);
      // Refetch everything now that write actions are available.
      await queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    clearTokens();
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({ status, isAuthenticated: status === 'authed', login, logout }),
    [status, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
