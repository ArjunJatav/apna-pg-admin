import { publicRequest, request } from '@/lib/api/client';
import { getStoredSession, storeSession } from '@/lib/api/session';
import type { AdminRole, ConsoleUser, LoginInput, SignupInput } from '@/types/auth';

interface OwnerAccount {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  organization: string | null;
}

interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

function toOwner(account: OwnerAccount, isReadOnly = false): ConsoleUser {
  return {
    id: account.id,
    fullName: account.name,
    email: account.email ?? '',
    organization: account.organization ?? '',
    phone: account.phone,
    role: 'pg_owner',
    isReadOnly,
  };
}

function toAdmin(account: AdminAccount): ConsoleUser {
  return {
    id: account.id,
    fullName: account.name,
    email: account.email,
    organization: 'Apna PG',
    phone: '',
    role: 'super_admin',
    adminRole: account.role,
    isReadOnly: false,
  };
}

function startOwnerSession({ user, ...tokens }: Tokens & { user: OwnerAccount }): ConsoleUser {
  storeSession({ role: 'pg_owner', ...tokens });
  return toOwner(user);
}

export async function signIn(input: LoginInput): Promise<ConsoleUser> {
  const { role, identifier, password, totpCode, rememberMe } = input;
  if (role === 'super_admin') {
    const { admin, accessToken } = await publicRequest<{
      admin: AdminAccount;
      accessToken: string;
    }>('/admin/auth/login', { email: identifier, password, totpCode });
    storeSession({ role, accessToken });
    return toAdmin(admin);
  }
  return startOwnerSession(
    await publicRequest('/auth/login', { identifier, password, rememberMe }),
  );
}

export async function signUp(input: SignupInput, otpCode: string): Promise<ConsoleUser> {
  const { fullName, organization, email, phone, password } = input;
  return startOwnerSession(
    await publicRequest('/auth/register', {
      name: fullName,
      organization,
      email,
      phone,
      password,
      otpCode,
    }),
  );
}

/** Sends a code by SMS. On a development server the code comes back too. */
export function sendOtp(
  phone: string,
  purpose: 'verify' | 'reset',
): Promise<{ expiresIn: number; devCode?: string }> {
  return publicRequest('/auth/otp/send', { phone, purpose });
}

export function resetPassword(phone: string, code: string, newPassword: string): Promise<void> {
  return publicRequest('/auth/password/reset', { phone, code, newPassword });
}

/** Who the stored session belongs to, or null when nobody is signed in. */
export async function loadUser(): Promise<ConsoleUser | null> {
  const session = getStoredSession();
  if (!session) return null;
  return session.role === 'super_admin'
    ? toAdmin(await request<AdminAccount>('/admin/auth/me'))
    : toOwner(await request<OwnerAccount>('/me'), Boolean(session.returnTo));
}

export async function signOut(): Promise<void> {
  const session = getStoredSession();
  storeSession(null);
  if (session?.refreshToken) {
    // The device is signed out either way; the server only forgets the token.
    await publicRequest('/auth/logout', { refreshToken: session.refreshToken }).catch(() => {});
  }
}

/** Opens an owner's account, read-only, and remembers the way back. */
export async function openOwnerAccount(ownerId: string): Promise<ConsoleUser | null> {
  const own = getStoredSession();
  if (!own) return null;
  const { accessToken } = await request<{ accessToken: string }>(
    `/admin/users/${ownerId}/impersonate`,
    { method: 'POST' },
  );
  storeSession({ role: 'pg_owner', accessToken, returnTo: own });
  return loadUser();
}

export function closeOwnerAccount(): Promise<ConsoleUser | null> {
  storeSession(getStoredSession()?.returnTo ?? null);
  return loadUser();
}
