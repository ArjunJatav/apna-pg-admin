import type { LoginInput, SignupInput } from '@/types/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+?91|0)?[6-9]\d{9}$/;
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const CODE_REGEX = /^\d{6}$/;

export const PASSWORD_HINT = 'At least 8 characters, with a capital letter, a number and a symbol.';

export const isPhone = (value: string): boolean => PHONE_REGEX.test(value.replace(/[\s-]/g, ''));
export const isEmail = (value: string): boolean => EMAIL_REGEX.test(value.trim());
export const isCode = (value: string): boolean => CODE_REGEX.test(value.trim());

/** Returns what is wrong with a new password, or null when it can be used. */
export function validateNewPassword(password: string, confirmPassword: string): string | null {
  if (!PASSWORD_REGEX.test(password)) return `Choose a stronger password. ${PASSWORD_HINT}`;
  return password === confirmPassword ? null : 'Passwords do not match.';
}

export function validateLogin(input: LoginInput): string | null {
  const isAdmin = input.role === 'super_admin';
  if (isAdmin && !isEmail(input.identifier)) return 'Enter a valid email address.';
  if (!isAdmin && !isEmail(input.identifier) && !isPhone(input.identifier)) {
    return 'Enter your email address or 10-digit mobile number.';
  }
  if (!input.password) return 'Enter your password.';
  if (isAdmin && !isCode(input.totpCode))
    return 'Enter the 6-digit code from your authenticator app.';
  return null;
}

export function validateSignup(input: SignupInput): string | null {
  if (input.fullName.trim().length < 2) return 'Enter your full name.';
  if (input.organization.trim().length < 2) return 'Enter your PG or business name.';
  if (!isEmail(input.email)) return 'Enter a valid email address.';
  if (!isPhone(input.phone)) return 'Enter a valid 10-digit mobile number.';
  return validateNewPassword(input.password, input.confirmPassword);
}
