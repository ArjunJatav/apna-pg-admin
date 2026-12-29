import React from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import type { UserRole } from '@/types/auth';

interface RoleSelectorProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  title: string;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { role: 'pg_owner', title: 'PG Owner', icon: Building2 },
  { role: 'super_admin', title: 'Super Admin', icon: ShieldCheck },
];

/** Switches between signing in as an owner and as an Apna PG admin. */
export function RoleSelector({ value, onChange }: RoleSelectorProps): React.JSX.Element {
  return (
    <div className="field-group">
      <span className="field-label">Sign in as</span>
      <div className="role-selector" role="radiogroup" aria-label="Sign in as">
        {ROLE_OPTIONS.map(option => {
          const Icon = option.icon;
          const isSelected = value === option.role;
          return (
            <button
              key={option.role}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`role-option ${isSelected ? 'active' : ''}`}
              onClick={() => onChange(option.role)}>
              <Icon size={15} />
              <span>{option.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
