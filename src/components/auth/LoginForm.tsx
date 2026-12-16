'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { RoleSelector } from '@/components/auth/RoleSelector';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/context/AuthContext';
import { validateLoginInput } from '@/lib/validation/auth';
import { DEMO_CREDENTIALS_BY_ROLE, isSupabaseAuthEnabled } from '@/services/authService';
import type { UserRole } from '@/types/auth';

/** Sign-in screen supporting Super Admin and PG Owner accounts. */
export function LoginForm(): React.JSX.Element {
  const router = useRouter();
  const { signIn } = useAuth();
  const [role, setRole] = useState<UserRole>('super_admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showDemoHelper = !isSupabaseAuthEnabled();
  const demoCreds = DEMO_CREDENTIALS_BY_ROLE[role];

  function handleRoleChange(nextRole: UserRole) {
    setRole(nextRole);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const validationError = validateLoginInput({ email, password });
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    const result = await signIn({ email, password, expectedRole: role });
    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }

    router.replace('/');
  }

  function fillDemoCredentials() {
    setEmail(demoCreds.email);
    setPassword(demoCreds.password);
    setError(null);
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        role === 'super_admin'
          ? 'Sign in as Super Admin to oversee all PG properties, owners, and billing.'
          : 'Sign in as PG Owner to manage your properties, tenants, rent, and complaints.'
      }
      footer={
        <>
          Need an account?{' '}
          <Link href="/signup" className="auth-link">
            Create an account
          </Link>
        </>
      }>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <RoleSelector value={role} onChange={handleRoleChange} label="Sign in as" />

        {error ? (
          <div className="auth-alert auth-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="field-group">
          <label className="field-label" htmlFor="login-email">
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            className="glass-input"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder={demoCreds.email}
            autoComplete="email"
            required
          />
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />

        <button type="submit" className="primary-btn auth-submit-btn" disabled={isSubmitting}>
          <span>
            {isSubmitting
              ? 'Signing in...'
              : role === 'super_admin'
                ? 'Sign In as Super Admin'
                : 'Sign In as PG Owner'}
          </span>
          <ArrowRight size={16} />
        </button>
      </form>

      {showDemoHelper ? (
        <div className="auth-demo-box">
          <div className="auth-demo-creds">
            <span>Demo {demoCreds.label}</span>
            <strong>{demoCreds.email}</strong>
            <span>Password: {demoCreds.password}</span>
          </div>
          <button
            type="button"
            className="glass-pill action-btn-sm"
            onClick={fillDemoCredentials}>
            Auto-fill
          </button>
        </div>
      ) : null}
    </AuthShell>
  );
}
