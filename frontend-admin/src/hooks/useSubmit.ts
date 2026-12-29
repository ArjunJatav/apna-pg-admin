'use client';

import type React from 'react';
import { useState } from 'react';
import { errorMessage } from '@/lib/api/errors';

/** Runs a form's action once at a time and keeps the message when it fails. */
export function useSubmit(action: () => Promise<void>) {
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function run() {
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setIsBusy(false);
    }
  }

  return {
    error,
    isBusy,
    clearError: () => setError(null),
    onSubmit: (event: React.FormEvent) => {
      event.preventDefault();
      void run();
    },
  };
}
