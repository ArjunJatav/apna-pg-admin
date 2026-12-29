import { AdminRole, UserRole } from '@prisma/client';

export const IS_PUBLIC_KEY = 'isPublic';
export const IS_ADMIN_ROUTE_KEY = 'isAdminRoute';
export const ROLES_KEY = 'roles';
export const ADMIN_ROLES_KEY = 'adminRoles';
export const IDEMPOTENT_KEY = 'idempotent';

export interface JwtUserPayload {
  userId: string;
  /** Null until the person has chosen a role. */
  role: UserRole | null;
  /** A super admin looking at an owner's account; may only read. */
  isImpersonated?: boolean;
}

export interface JwtAdminPayload {
  adminId: string;
  email: string;
  role: AdminRole;
}
