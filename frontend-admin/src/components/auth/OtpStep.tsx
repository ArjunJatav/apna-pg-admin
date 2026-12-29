'use client';

import React, { useEffect, useState } from 'react';
import { TextField } from '@/components/ui/Field';
import { ActionButton } from '@/components/ui/ActionButton';

const RESEND_SECONDS = 30;

interface OtpStepProps {
  phone: string;
  /** Sent back by development servers, which have no SMS. */
  devCode?: string;
  code: string;
  onCodeChange: (code: string) => void;
  onResend: () => Promise<void>;
  onChangePhone: () => void;
}

/** Asks for the code sent by SMS, with a timed resend. */
export function OtpStep({
  phone,
  devCode,
  code,
  onCodeChange,
  onResend,
  onChangePhone,
}: OtpStepProps): React.JSX.Element {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = window.setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  return (
    <>
      <TextField
        label="Code from SMS"
        hint={devCode ? `Test server: the code is ${devCode}` : `Sent to ${phone}`}
        value={code}
        onChange={onCodeChange}
        inputMode="numeric"
        maxLength={6}
        autoComplete="one-time-code"
        autoFocus
      />
      <div className="auth-options">
        <ActionButton onAction={onChangePhone}>Change number</ActionButton>
        <ActionButton
          disabled={secondsLeft > 0}
          success="A new code is on its way."
          onAction={async () => {
            await onResend();
            setSecondsLeft(RESEND_SECONDS);
          }}>
          {secondsLeft > 0 ? `Send again in ${secondsLeft}s` : 'Send again'}
        </ActionButton>
      </div>
    </>
  );
}
