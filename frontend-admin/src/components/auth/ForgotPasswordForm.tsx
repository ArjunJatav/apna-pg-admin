'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { OtpStep } from '@/components/auth/OtpStep';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/Alert';
import { TextField } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useToast } from '@/components/ui/Toast';
import { useSubmit } from '@/hooks/useSubmit';
import { isCode, isPhone, PASSWORD_HINT, validateNewPassword } from '@/lib/validation/auth';
import { resetPassword, sendOtp } from '@/services/authService';

/** Lets an owner choose a new password with a code sent to their phone. */
export function ForgotPasswordForm(): React.JSX.Element {
  const router = useRouter();
  const { showSuccess } = useToast();
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState<{ devCode?: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const sendCode = async () => setSent(await sendOtp(phone, 'reset'));

  const { error, isBusy, onSubmit, clearError } = useSubmit(async () => {
    if (!sent) {
      if (!isPhone(phone)) throw new Error('Enter a valid 10-digit mobile number.');
      return sendCode();
    }
    if (!isCode(code)) throw new Error('Enter the 6-digit code.');
    const problem = validateNewPassword(password, confirmPassword);
    if (problem) throw new Error(problem);
    await resetPassword(phone, code, password);
    showSuccess('Password changed. Sign in with the new one.');
    router.replace('/login');
  });

  return (
    <AuthShell
      title="Reset your password"
      subtitle={
        sent
          ? 'Enter the code and choose a new password.'
          : 'We will send a code to the mobile number on your account.'
      }
      footer={
        <Link href="/login" className="auth-link">
          Back to sign in
        </Link>
      }>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {sent ? (
          <>
            <OtpStep
              phone={phone}
              devCode={sent.devCode}
              code={code}
              onCodeChange={setCode}
              onResend={sendCode}
              onChangePhone={() => {
                setSent(null);
                setCode('');
                clearError();
              }}
            />
            <PasswordInput
              id="reset-password"
              label="New password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              hint={PASSWORD_HINT}
            />
            <PasswordInput
              id="reset-confirm-password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />
          </>
        ) : (
          <TextField
            label="Mobile number"
            value={phone}
            onChange={setPhone}
            type="tel"
            placeholder="10 digits"
            autoComplete="tel"
          />
        )}
        <SubmitButton isBusy={isBusy}>{sent ? 'Change password' : 'Send code'}</SubmitButton>
      </form>
    </AuthShell>
  );
}
