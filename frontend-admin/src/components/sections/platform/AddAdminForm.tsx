'use client';

import React, { useState } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { SelectField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PASSWORD_HINT, validateNewPassword } from '@/lib/validation/auth';
import { createAdmin } from '@/services/platformService';
import type { AdminRole } from '@/types/auth';

const ROLES: { value: AdminRole; label: string }[] = [
  { value: 'support', label: 'Support: tickets, ID checks, viewing' },
  { value: 'operations', label: 'Operations: also users, plans, broadcasts' },
  { value: 'super_admin', label: 'Super admin: everything' },
];

interface AddAdminFormProps {
  onSaved: () => Promise<void>;
  onClose: () => void;
}

/** Adds a team member, then shows their authenticator key once. */
export function AddAdminForm({ onSaved, onClose }: AddAdminFormProps): React.JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('support');
  const [totpSecret, setTotpSecret] = useState<string | null>(null);

  if (totpSecret) {
    return (
      <GlassCard className="inline-form-card">
        <h2 className="section-title">Authenticator key for {name}</h2>
        <p>
          Add this key to Google Authenticator or a similar app. It is shown only now and is needed
          at every sign-in.
        </p>
        <code className="secret-code">{totpSecret}</code>
        <div>
          <ActionButton variant="primary" onAction={onClose}>
            I have saved it
          </ActionButton>
        </div>
      </GlassCard>
    );
  }

  // The form stays open after saving, to show the key, so its close button is separate.
  return (
    <FormCard
      title="Add an admin"
      submitLabel="Add admin"
      success="Admin added."
      extraActions={<ActionButton onAction={onClose}>Cancel</ActionButton>}
      onSubmit={async () => {
        const problem = validateNewPassword(password, password);
        if (problem) throw new Error(problem);
        const created = await createAdmin({ name, email, password, role });
        setTotpSecret(created.totpSecret);
        await onSaved();
      }}>
      <div className="inline-form-grid">
        <TextField label="Name" value={name} onChange={setName} minLength={2} required />
        <TextField label="Email" type="email" value={email} onChange={setEmail} required />
        <PasswordInput
          id="admin-password"
          label="First password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={PASSWORD_HINT}
        />
        <SelectField label="Role" value={role} onChange={setRole} options={ROLES} />
      </div>
    </FormCard>
  );
}
