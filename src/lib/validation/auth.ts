import type { LoginInput, SignupInput } from '@/types/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Validates login credentials before submitting to the auth service. */
export function validateLoginInput(input: LoginInput): string | null {
  const email = normalizeEmail(input.email);
  if (!email) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address.';
  }
  if (!input.password) {
    return 'Password is required.';
  }
  return null;
}

/** Validates signup registration fields and password confirmation. */
export function validateSignupInput(input: SignupInput): string | null {
  if (input.fullName.trim().length < 2) {
    return 'Full name must be at least 2 characters.';
  }
  if (input.organization.trim().length < 2) {
    return 'Organization or PG group name is required.';
  }

  const email = normalizeEmail(input.email);
  if (!email || !EMAIL_REGEX.test(email)) {
    return 'Please enter a valid work email address.';
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (input.password !== input.confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}
