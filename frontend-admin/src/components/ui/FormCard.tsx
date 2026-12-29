'use client';

import React from 'react';
import { X } from 'lucide-react';
import { ActionButton } from '@/components/ui/ActionButton';
import { Alert } from '@/components/ui/Alert';
import { GlassCard } from '@/components/ui/GlassCard';
import { useToast } from '@/components/ui/Toast';
import { useSubmit } from '@/hooks/useSubmit';

interface FormCardProps {
  title: string;
  submitLabel: string;
  /** Throws to keep the form open and show why. */
  onSubmit: () => Promise<unknown>;
  /** Shown when it worked. */
  success: string;
  /** Called after saving, and by the close button. */
  onClose?: () => void;
  isDisabled?: boolean;
  /** Buttons placed before the submit button. */
  extraActions?: React.ReactNode;
  children: React.ReactNode;
}

/** A form in a card: keeps the button busy, shows errors in place, closes when saved. */
export function FormCard({
  title,
  submitLabel,
  onSubmit,
  success,
  onClose,
  isDisabled,
  extraActions,
  children,
}: FormCardProps): React.JSX.Element {
  const { showSuccess } = useToast();
  const {
    error,
    isBusy,
    onSubmit: handleSubmit,
  } = useSubmit(async () => {
    await onSubmit();
    showSuccess(success);
    onClose?.();
  });

  return (
    <GlassCard className="inline-form-card">
      <div className="table-header-row">
        <h2 className="section-title">{title}</h2>
        {onClose ? (
          <ActionButton onAction={onClose}>
            <X size={13} aria-label="Close" />
          </ActionButton>
        ) : null}
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {children}
        {error ? <Alert>{error}</Alert> : null}
        <div className="inline-form-actions">
          {extraActions}
          <button
            type="submit"
            className="primary-btn action-btn-sm"
            disabled={isBusy || isDisabled}>
            {isBusy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </GlassCard>
  );
}
