import type { UserRole } from '@/types/auth';

const STORAGE_KEY = 'apnapg-admin-session';

export interface StoredSession {
  role: UserRole;
  accessToken: string;
  /** Owners only; admin sessions end after 8 hours. */
  refreshToken?: string;
  /** Set while a super admin looks at an owner's account. Their own session. */
  returnTo?: StoredSession;
}

const listeners = new Set<() => void>();

export function getStoredSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as StoredSession | null;
  } catch {
    return null;
  }
}

export function storeSession(session: StoredSession | null): void {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}

/** The server no longer accepts this session: go back to the admin's own, or sign out. */
export function endSession(): void {
  storeSession(getStoredSession()?.returnTo ?? null);
  listeners.forEach(listener => listener());
}

export function onSessionEnded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
