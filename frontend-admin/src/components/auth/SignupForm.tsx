'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { RoleSelector } from '@/components/auth/RoleSelector';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/context/AuthContext';
import { validateSignupInput } from '@/lib/validation/auth';
import { isSupabaseAuthEnabled } from '@/services/authService';
import type { UserRole } from '@/types/auth';

/** Account registration screen supporting Super Admin and PG Owner roles. */
export function SignupForm(): React.JSX.Element {
  const router = useRouter();
  const { signUp } = useAuth();
  const isSupabaseEnabled = isSupabaseAuthEnabled();
  const [role, setRole] = useState<UserRole>('pg_owner');
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessNotice(null);

    const payload = { fullName, organization, email, password, confirmPassword, role };
    const validationError = validateSignupInput(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    const result = await signUp(payload);
    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to create account.');
      return;
    }

    if (result.requiresEmailConfirmation) {
      setSuccessNotice(
        'Account created. Please check your inbox to verify your email before signing in.',
      );
      return;
    }

    router.replace('/');
  }

  const orgLabel = role === 'super_admin' ? 'Organization' : 'PG / Hostel Name';
  const orgPlaceholder = role === 'super_admin' ? 'Apna PG HQ' : 'Sai Krupa PG';

  return (
    <AuthShell
      title="Create account"
      subtitle={
        role === 'super_admin'
          ? 'Provision Super Admin access for platform-wide PG operations.'
          : 'Register as a PG Owner to manage your property, tenants, and billing.'
      }
      footer={
        <>
          Already registered?{' '}
          <Link href="/login" className="auth-link">
            Sign in instead
          </Link>
        </>
      }>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {isSupabaseEnabled ? (
          <p className="auth-subtitle">
            PG Owner accounts can register here. Super Admin access is provisioned by an existing
            administrator.
          </p>
        ) : (
          <RoleSelector value={role} onChange={setRole} label="Register as" />
        )}

        {error ? (
          <div className="auth-alert auth-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {successNotice ? (
          <div className="auth-alert auth-alert-success" role="status">
            <CheckCircle2 size={16} />
            <span>{successNotice}</span>
          </div>
        ) : null}

        <div className="field-group">
          <label className="field-label" htmlFor="signup-name">
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            className="glass-input"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            placeholder={role === 'super_admin' ? 'Arjun Jatav' : 'Rajesh Sharma'}
            autoComplete="name"
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-org">
            {orgLabel}
          </label>
          <input
            id="signup-org"
            type="text"
            className="glass-input"
            value={organization}
            onChange={e => setOrganization(e.target.value)}
            placeholder={orgPlaceholder}
            autoComplete="organization"
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-email">
            Email Address
          </label>
          <input
            id="signup-email"
            type="email"
            className="glass-input"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder={role === 'super_admin' ? 'admin@apnapg.in' : 'owner@apnapg.in'}
            autoComplete="email"
            required
          />
        </div>

        <PasswordInput
          id="signup-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint="Minimum 8 characters."
        />

        <PasswordInput
          id="signup-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
        />

        <button type="submit" className="primary-btn auth-submit-btn" disabled={isSubmitting}>
          <span>
            {isSubmitting
              ? 'Creating account...'
              : !isSupabaseEnabled && role === 'super_admin'
                ? 'Create Super Admin Account'
                : 'Create PG Owner Account'}
          </span>
          <ArrowRight size={16} />
        </button>
      </form>
    </AuthShell>
  );
}
