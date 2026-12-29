'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/AuthShell';
import { RoleSelector } from '@/components/auth/RoleSelector';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/Alert';
import { CheckboxField, TextField } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/context/AuthContext';
import { useSubmit } from '@/hooks/useSubmit';
import { validateLogin } from '@/lib/validation/auth';
import type { LoginInput } from '@/types/auth';

const EMPTY: LoginInput = {
  role: 'pg_owner',
  identifier: '',
  password: '',
  totpCode: '',
  rememberMe: true,
};

export function LoginForm(): React.JSX.Element {
  const { signIn } = useAuth();
  const [input, setInput] = useState(EMPTY);
  const change = (values: Partial<LoginInput>) => setInput(current => ({ ...current, ...values }));
  const isAdmin = input.role === 'super_admin';

  const { error, isBusy, onSubmit, clearError } = useSubmit(async () => {
    const problem = validateLogin(input);
    if (problem) throw new Error(problem);
    await signIn(input);
  });

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        isAdmin
          ? 'Sign in to look after every PG, owner and plan on Apna PG.'
          : 'Sign in to manage your properties, tenants, rent and complaints.'
      }
      footer={
        isAdmin ? (
          'Admin accounts are added by a super admin.'
        ) : (
          <>
            New to Apna PG?{' '}
            <Link href="/signup" className="auth-link">
              Create an account
            </Link>
          </>
        )
      }>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <RoleSelector
          value={input.role}
          onChange={role => {
            change({ role });
            clearError();
          }}
        />
        {error ? <Alert>{error}</Alert> : null}
        <TextField
          label={isAdmin ? 'Email address' : 'Email or mobile number'}
          value={input.identifier}
          onChange={identifier => change({ identifier })}
          autoComplete="username"
        />
        <PasswordInput
          id="login-password"
          label="Password"
          value={input.password}
          onChange={password => change({ password })}
          autoComplete="current-password"
        />
        {isAdmin ? (
          <TextField
            label="Authenticator code"
            value={input.totpCode}
            onChange={totpCode => change({ totpCode })}
            placeholder="6 digits"
            inputMode="numeric"
            maxLength={6}
            autoComplete="one-time-code"
          />
        ) : (
          <div className="auth-options">
            <CheckboxField
              label="Keep me signed in"
              checked={input.rememberMe}
              onChange={rememberMe => change({ rememberMe })}
            />
            <Link href="/forgot-password" className="auth-link">
              Forgot password?
            </Link>
          </div>
        )}
        <SubmitButton isBusy={isBusy}>Sign in</SubmitButton>
      </form>
    </AuthShell>
  );
}
