import type { AdminSection } from '@/types/admin';
import type { UserRole } from '@/types/auth';

export const ROLE_DISPLAY_LABEL: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  pg_owner: 'PG Owner',
};

export const ROLE_CONSOLE_SUBTITLE: Record<UserRole, string> = {
  super_admin: 'Super Admin Console',
  pg_owner: 'PG Owner Portal',
};

export interface RoleCapabilities {
  canViewAllOwners: boolean;
  canArchiveProperties: boolean;
  canCreateProperty: boolean;
  canManageInventory: boolean;
  canOnboardTenant: boolean;
  canCheckOutTenant: boolean;
  canVerifyKyc: boolean;
  canRecordInvoicePayment: boolean;
  canManageExpenses: boolean;
  canAdvanceComplaint: boolean;
  canSendWhatsAppNotice: boolean;
}

const CAPABILITIES_BY_ROLE: Record<UserRole, RoleCapabilities> = {
  super_admin: {
    canViewAllOwners: true,
    canArchiveProperties: true,
    canCreateProperty: false,
    canManageInventory: false,
    canOnboardTenant: false,
    canCheckOutTenant: false,
    canVerifyKyc: true,
    canRecordInvoicePayment: false,
    canManageExpenses: false,
    canAdvanceComplaint: false,
    canSendWhatsAppNotice: false,
  },
  pg_owner: {
    canViewAllOwners: false,
    canArchiveProperties: false,
    canCreateProperty: true,
    canManageInventory: true,
    canOnboardTenant: true,
    canCheckOutTenant: true,
    canVerifyKyc: false,
    canRecordInvoicePayment: true,
    canManageExpenses: true,
    canAdvanceComplaint: true,
    canSendWhatsAppNotice: true,
  },
};

const ALLOWED_SECTIONS_BY_ROLE: Record<UserRole, readonly AdminSection[]> = {
  super_admin: ['overview', 'properties', 'inventory', 'owners', 'tenants', 'billing', 'expenses', 'complaints'],
  pg_owner: ['overview', 'properties', 'inventory', 'tenants', 'billing', 'expenses', 'complaints'],
};

/** Returns fine-grained feature capabilities for a given user role. */
export function getRoleCapabilities(role: UserRole): RoleCapabilities {
  return CAPABILITIES_BY_ROLE[role];
}

/** Returns whether the given user role is permitted to access a console section. */
export function canAccessSection(role: UserRole, section: AdminSection): boolean {
  return ALLOWED_SECTIONS_BY_ROLE[role].includes(section);
}

/** Returns the default landing section for a user role. */
export function getDefaultSectionForRole(_role: UserRole): AdminSection {
  return 'overview';
}
