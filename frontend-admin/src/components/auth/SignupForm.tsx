'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/AuthShell';
import { OtpStep } from '@/components/auth/OtpStep';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/Alert';
import { TextField } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/context/AuthContext';
import { useSubmit } from '@/hooks/useSubmit';
import { isCode, PASSWORD_HINT, validateSignup } from '@/lib/validation/auth';
import { sendOtp } from '@/services/authService';
import type { SignupInput } from '@/types/auth';

const EMPTY: SignupInput = {
  fullName: '',
  organization: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

/** Registers a PG owner: details first, then a code sent to their phone. */
export function SignupForm(): React.JSX.Element {
  const { signUp } = useAuth();
  const [input, setInput] = useState(EMPTY);
  const change = (values: Partial<SignupInput>) => setInput(current => ({ ...current, ...values }));
  const [sent, setSent] = useState<{ devCode?: string } | null>(null);
  const [code, setCode] = useState('');

  const sendCode = async () => setSent(await sendOtp(input.phone, 'verify'));

  const { error, isBusy, onSubmit, clearError } = useSubmit(async () => {
    if (!sent) {
      const problem = validateSignup(input);
      if (problem) throw new Error(problem);
      return sendCode();
    }
    if (!isCode(code)) throw new Error('Enter the 6-digit code.');
    await signUp(input, code);
  });

  return (
    <AuthShell
      title={sent ? 'Check your phone' : 'Create your account'}
      subtitle={
        sent
          ? 'Enter the code to finish creating your account.'
          : 'For PG owners: manage properties, tenants and rent in one place.'
      }
      footer={
        <>
          Already registered?{' '}
          <Link href="/login" className="auth-link">
            Sign in
          </Link>
        </>
      }>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {sent ? (
          <OtpStep
            phone={input.phone}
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
        ) : (
          <>
            <TextField
              label="Full name"
              value={input.fullName}
              onChange={fullName => change({ fullName })}
              autoComplete="name"
            />
            <TextField
              label="PG or business name"
              value={input.organization}
              onChange={organization => change({ organization })}
              autoComplete="organization"
            />
            <TextField
              label="Mobile number"
              value={input.phone}
              onChange={phone => change({ phone })}
              type="tel"
              placeholder="10 digits"
              autoComplete="tel"
            />
            <TextField
              label="Email address"
              value={input.email}
              onChange={email => change({ email })}
              type="email"
              autoComplete="email"
            />
            <PasswordInput
              id="signup-password"
              label="Password"
              value={input.password}
              onChange={password => change({ password })}
              autoComplete="new-password"
              hint={PASSWORD_HINT}
            />
            <PasswordInput
              id="signup-confirm-password"
              label="Confirm password"
              value={input.confirmPassword}
              onChange={confirmPassword => change({ confirmPassword })}
              autoComplete="new-password"
            />
          </>
        )}
        <SubmitButton isBusy={isBusy}>{sent ? 'Create account' : 'Continue'}</SubmitButton>
      </form>
    </AuthShell>
  );
}
