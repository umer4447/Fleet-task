// Token storage for the JWT demo.
//
// Tradeoff: we keep tokens in localStorage because this is a client-only SPA that
// talks to DRF with an Authorization header. localStorage survives reloads and is
// trivial to wire up, but it is readable by JavaScript and therefore exposed to XSS.
// A production app should prefer an httpOnly cookie set by a server (e.g. a Next.js
// route handler) so the token is never reachable from client JS.

const ACCESS_KEY = 'fleet_access_token';
const REFRESH_KEY = 'fleet_refresh_token';

type Listener = () => void;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener();
}

/**
 * Subscribe to token changes — used by `useSyncExternalStore` in AuthProvider.
 * Also listens for the `storage` event so a login/logout in another tab is
 * reflected here.
 */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === ACCESS_KEY || event.key === null) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getAccess(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_KEY);
}

export function getRefresh(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACCESS_KEY, access);
  window.localStorage.setItem(REFRESH_KEY, refresh);
  emit();
}

export function setAccess(access: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACCESS_KEY, access);
  emit();
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  emit();
}
