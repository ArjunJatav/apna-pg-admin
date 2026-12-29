'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { errorMessage } from '@/lib/api/errors';
import { onSessionEnded } from '@/lib/api/session';
import * as auth from '@/services/authService';
import type { ConsoleUser, LoginInput, SignupInput } from '@/types/auth';

interface AuthContextValue {
  user: ConsoleUser | null;
  isChecking: boolean;
  /** The server could not be reached, so it is not known who is signed in. */
  checkError: string | null;
  recheck: () => Promise<void>;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: SignupInput, otpCode: string) => Promise<void>;
  signOut: () => Promise<void>;
  openOwnerAccount: (ownerId: string) => Promise<void>;
  closeOwnerAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Shares who is signed in, and the actions that change it, with every page. */
export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<ConsoleUser | null>(null);
  const [isChecking, setIsChecking] = useState(true);
  const [checkError, setCheckError] = useState<string | null>(null);

  const recheck = useCallback(async () => {
    setIsChecking(true);
    setCheckError(null);
    try {
      setUser(await auth.loadUser());
    } catch (error) {
      setUser(null);
      // After a refused session nothing is stored, and the sign-in page opens.
      setCheckError(errorMessage(error));
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void recheck();
  }, [recheck]);

  useEffect(
    () =>
      onSessionEnded(() => {
        void auth.loadUser().then(setUser, () => setUser(null));
      }),
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isChecking,
      checkError,
      recheck,
      signIn: async input => setUser(await auth.signIn(input)),
      signUp: async (input, otpCode) => setUser(await auth.signUp(input, otpCode)),
      signOut: async () => {
        await auth.signOut();
        setUser(null);
      },
      openOwnerAccount: async ownerId => setUser(await auth.openOwnerAccount(ownerId)),
      closeOwnerAccount: async () => setUser(await auth.closeOwnerAccount()),
    }),
    [user, isChecking, checkError, recheck],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Reads the signed-in user; only works inside AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider.');
  return context;
}
