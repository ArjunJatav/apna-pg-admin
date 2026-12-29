export type UserRole = 'super_admin' | 'pg_owner';

/** What an Apna PG team member may do. */
export type AdminRole = 'super_admin' | 'operations' | 'support';

export interface ConsoleUser {
  id: string;
  fullName: string;
  email: string;
  organization: string;
  phone: string;
  role: UserRole;
  adminRole?: AdminRole;
  /** A super admin is looking at this owner's account; nothing can be changed. */
  isReadOnly: boolean;
}

export interface LoginInput {
  role: UserRole;
  /** Email, or a mobile number for owners. */
  identifier: string;
  password: string;
  /** Super admins only. */
  totpCode: string;
  rememberMe: boolean;
}

export interface SignupInput {
  fullName: string;
  organization: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}
