'use client';

import React, { useState } from 'react';
import { useToast } from '@/components/ui/Toast';

const CLASS_BY_VARIANT = {
  primary: 'primary-btn',
  plain: 'glass-pill',
  danger: 'danger-btn',
};

interface ActionButtonProps {
  /** May return a promise; the button waits for it and reports a failure. */
  onAction: () => unknown;
  variant?: keyof typeof CLASS_BY_VARIANT;
  /** Asked before the action runs. */
  confirm?: string;
  /** Shown when it worked. */
  success?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

/** A small button that cannot be pressed twice while its action runs. */
export function ActionButton({
  onAction,
  variant = 'plain',
  confirm,
  success,
  disabled,
  children,
}: ActionButtonProps): React.JSX.Element {
  const { showSuccess, showError } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function handleClick() {
    if (confirm && !window.confirm(confirm)) return;
    setIsBusy(true);
    try {
      await onAction();
      if (success) showSuccess(success);
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={`${CLASS_BY_VARIANT[variant]} action-btn-sm btn-with-icon`}
      disabled={disabled || isBusy}
      onClick={() => void handleClick()}>
      {children}
    </button>
  );
}
