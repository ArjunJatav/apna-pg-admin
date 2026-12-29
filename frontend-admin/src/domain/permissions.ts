import type { ConsoleUser, UserRole } from '@/types/auth';

export type Section =
  | 'overview'
  | 'properties'
  | 'inventory'
  | 'owners'
  | 'tenants'
  | 'billing'
  | 'expenses'
  | 'complaints'
  | 'notices'
  | 'plans'
  | 'broadcasts'
  | 'subscription'
  | 'support'
  | 'reports'
  | 'settings';

export const ROLE_CONSOLE_SUBTITLE: Record<UserRole, string> = {
  super_admin: 'Super Admin Console',
  pg_owner: 'PG Owner Portal',
};

const OWNER_SECTIONS: readonly Section[] = [
  'overview',
  'properties',
  'inventory',
  'tenants',
  'billing',
  'expenses',
  'complaints',
  'notices',
  'reports',
  'subscription',
  'support',
  'settings',
];

const SUPPORT_SECTIONS: readonly Section[] = [
  'overview',
  'properties',
  'inventory',
  'owners',
  'tenants',
  'billing',
  'expenses',
  'complaints',
  'support',
];

const OPERATIONS_SECTIONS: readonly Section[] = [
  ...SUPPORT_SECTIONS,
  'plans',
  'broadcasts',
  'reports',
];

/** The pages a person can open, in menu order. The API checks the same rules. */
export function sectionsFor(user: ConsoleUser): readonly Section[] {
  if (user.role === 'pg_owner') return OWNER_SECTIONS;
  if (user.adminRole === 'support') return SUPPORT_SECTIONS;
  return user.adminRole === 'operations'
    ? OPERATIONS_SECTIONS
    : [...OPERATIONS_SECTIONS, 'settings'];
}

export interface Capabilities {
  /** Add and change the records of a PG. Only its owner does this. */
  canManagePg: boolean;
  /** Archive or restore a property. */
  canArchiveProperties: boolean;
  canVerifyKyc: boolean;
  /** Suspend, export or delete accounts. */
  canManageUsers: boolean;
}

export function capabilitiesOf(user: ConsoleUser): Capabilities {
  const isOwner = user.role === 'pg_owner';
  const isSeniorAdmin = !isOwner && user.adminRole !== 'support';
  return {
    canManagePg: isOwner && !user.isReadOnly,
    canArchiveProperties: isSeniorAdmin || (isOwner && !user.isReadOnly),
    canVerifyKyc: !isOwner,
    canManageUsers: isSeniorAdmin,
  };
}
