import type { DataSource } from '@/types/admin';

export type UserRole = 'super_admin' | 'pg_owner';

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  organization: string;
  role: UserRole;
}

export interface AuthSession {
  user: AdminUser;
  mode: DataSource;
  signedInAt: string;
}

export interface LoginInput {
  email: string;
  password: string;
  expectedRole?: UserRole;
}

export interface SignupInput {
  fullName: string;
  organization: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: UserRole;
}

export interface AuthMutationResult {
  ok: boolean;
  session?: AuthSession;
  requiresEmailConfirmation?: boolean;
  error?: string;
}
