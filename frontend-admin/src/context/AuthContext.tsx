'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getCurrentSession,
  signInAdmin,
  signOutAdmin,
  signUpAdmin,
} from '@/services/authService';
import type { AuthMutationResult, AuthSession, LoginInput, SignupInput } from '@/types/auth';

interface AuthContextValue {
  session: AuthSession | null;
  isChecking: boolean;
  isAuthenticated: boolean;
  signIn: (input: LoginInput) => Promise<AuthMutationResult>;
  signUp: (input: SignupInput) => Promise<AuthMutationResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Provides shared admin authentication state and actions across routes. */
export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function hydrateSession() {
      const current = await getCurrentSession();
      if (!cancelled) {
        setSession(current);
        setIsChecking(false);
      }
    }

    void hydrateSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (input: LoginInput): Promise<AuthMutationResult> => {
    const result = await signInAdmin(input);
    if (result.ok && result.session) {
      setSession(result.session);
    }
    return result;
  }, []);

  const signUp = useCallback(async (input: SignupInput): Promise<AuthMutationResult> => {
    const result = await signUpAdmin(input);
    if (result.ok && result.session) {
      setSession(result.session);
    }
    return result;
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    await signOutAdmin();
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isChecking,
      isAuthenticated: session !== null,
      signIn,
      signUp,
      signOut,
    }),
    [session, isChecking, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Reads the current AuthContext value; must be used inside AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
