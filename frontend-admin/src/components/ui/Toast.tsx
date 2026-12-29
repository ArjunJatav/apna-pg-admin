'use client';

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { errorMessage } from '@/lib/api/errors';

const VISIBLE_MS = 5000;

interface Toast {
  tone: 'error' | 'success';
  text: string;
}

interface ToastContextValue {
  showSuccess: (text: string) => void;
  showError: (error: unknown) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Shows a short message at the bottom of the screen after an action. */
export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback((next: Toast) => {
    window.clearTimeout(timer.current);
    setToast(next);
    timer.current = window.setTimeout(() => setToast(null), VISIBLE_MS);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      showSuccess: text => show({ tone: 'success', text }),
      showError: error => show({ tone: 'error', text: errorMessage(error) }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="toast">
          <Alert tone={toast.tone}>{toast.text}</Alert>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider.');
  return context;
}
