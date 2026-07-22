import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

import { clearTokens, getAccess, getRefresh, setAccess } from '@/lib/auth/token-store';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15_000,
});

// Attach the access token to every outgoing request.
apiClient.interceptors.request.use((config) => {
  const token = getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A single in-flight refresh shared by all concurrent 401s so we only refresh once.
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refresh = getRefresh();
  if (!refresh) throw new Error('No refresh token available');
  // Bare axios call (not apiClient) to avoid re-entering the interceptors.
  const response = await axios.post<{ access: string }>(`${apiBaseUrl}/auth/token/refresh/`, {
    refresh,
  });
  setAccess(response.data.access);
  return response.data.access;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    const status = error.response?.status;
    const isAuthCall = (original?.url ?? '').includes('/auth/token');

    if (status === 401 && original && !original._retry && !isAuthCall && getRefresh()) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise ?? refreshAccessToken();
        const access = await refreshPromise;
        original.headers.Authorization = `Bearer ${access}`;
        return apiClient(original);
      } catch (refreshError) {
        // Refresh failed -> clear tokens. The store notifies AuthProvider, which
        // drops back to the anonymous state and hides write controls.
        clearTokens();
        return Promise.reject(refreshError);
      } finally {
        refreshPromise = null;
      }
    }

    return Promise.reject(error);
  },
);

// Normalizes a DRF error response into a human-readable message for UI display.
export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') {
      if ('detail' in data && typeof data.detail === 'string') return data.detail;
      const parts: string[] = [];
      for (const [field, value] of Object.entries(data as Record<string, unknown>)) {
        const text = Array.isArray(value) ? value.join(', ') : String(value);
        parts.push(field === 'non_field_errors' ? text : `${field}: ${text}`);
      }
      if (parts.length) return parts.join(' · ');
    }
    return error.message;
  }
  return 'Something went wrong.';
}
