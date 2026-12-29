'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { ResourceView } from '@/components/ui/ResourceView';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { useResource } from '@/hooks/useResource';
import { PASSWORD_HINT, validateNewPassword } from '@/lib/validation/auth';
import {
  changePassword,
  fetchProfile,
  updateProfile,
  type OwnerProfile,
} from '@/services/ownerService';

/** The owner's own details and password. */
export function SettingsSection({ user }: SectionProps): React.JSX.Element {
  const profile = useResource(fetchProfile);
  return (
    <>
      <ResourceView resource={profile}>
        {data => <ProfileForm profile={data} isReadOnly={user.isReadOnly} />}
      </ResourceView>
      {user.isReadOnly ? null : <PasswordForm />}
    </>
  );
}

interface ProfileFormProps {
  profile: OwnerProfile;
  isReadOnly: boolean;
}

function ProfileForm({ profile, isReadOnly }: ProfileFormProps): React.JSX.Element {
  const { recheck } = useAuth();
  const [form, setForm] = useState({
    name: profile.name,
    organization: profile.organization ?? '',
    email: profile.email ?? '',
    upiId: profile.upiId ?? '',
  });
  const change = (values: Partial<typeof form>) => setForm(current => ({ ...current, ...values }));

  return (
    <FormCard
      title="Your details"
      submitLabel="Save changes"
      success="Details saved."
      isDisabled={isReadOnly}
      onSubmit={async () => {
        await updateProfile(form);
        await recheck();
      }}>
      <div className="inline-form-grid">
        <TextField
          label="Full name"
          value={form.name}
          onChange={name => change({ name })}
          minLength={2}
          required
        />
        <TextField
          label="PG or business name"
          value={form.organization}
          onChange={organization => change({ organization })}
        />
        <TextField
          label="Email address"
          type="email"
          value={form.email}
          onChange={email => change({ email })}
        />
        <TextField
          label="UPI ID for rent"
          hint="Tenants pay rent to this ID."
          value={form.upiId}
          onChange={upiId => change({ upiId })}
          placeholder="name@bank"
        />
      </div>
    </FormCard>
  );
}

function PasswordForm(): React.JSX.Element {
  const { signOut } = useAuth();
  const { showSuccess } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  async function submit() {
    const problem = validateNewPassword(newPassword, confirmPassword);
    if (problem) throw new Error(problem);
    await changePassword({ currentPassword, newPassword });
    await signOut();
    showSuccess('Password changed. Sign in with the new one.');
  }

  return (
    <FormCard
      title="Change password"
      submitLabel="Change password"
      success="Password changed."
      onSubmit={submit}>
      <p className="cell-muted">You will be signed out everywhere, including the app.</p>
      <div className="inline-form-grid">
        <PasswordInput
          id="current-password"
          label="Current password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
        />
        <PasswordInput
          id="new-password"
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          hint={PASSWORD_HINT}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
        />
      </div>
    </FormCard>
  );
}
