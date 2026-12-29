import { User } from '@prisma/client';

/** What an account may see about itself. Never includes the password hash. */
export function presentUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    organization: user.organization,
    upiId: user.upiId,
    hasPassword: user.passwordHash !== null,
  };
}
