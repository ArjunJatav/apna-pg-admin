import * as bcrypt from 'bcryptjs';

export const PASSWORD_RULE_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
export const PASSWORD_RULE_MESSAGE =
  'Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 symbol';

export function isStrongPassword(password: string): boolean {
  return PASSWORD_RULE_REGEX.test(password ?? '');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
