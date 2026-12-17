import type { User } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ROLE_DISPLAY_LABEL } from '@/domain/permissions';
import { getSupabaseClient } from '@/lib/supabase/client';
import { normalizeEmail } from '@/lib/validation/auth';
import type {
  AdminUser,
  AuthMutationResult,
  AuthSession,
  LoginInput,
  SignupInput,
  UserRole,
} from '@/types/auth';

const SESSION_STORAGE_KEY = 'apnapg_admin_session';
const USERS_STORAGE_KEY = 'apnapg_admin_users';

export const DEMO_CREDENTIALS_BY_ROLE: Record<
  UserRole,
  { email: string; password: string; label: string }
> = {
  super_admin: {
    email: 'admin@apnapg.in',
    password: 'Admin@123',
    label: 'Super Admin',
  },
  pg_owner: {
    email: 'owner@apnapg.in',
    password: 'Owner@123',
    label: 'PG Owner (Rajesh Sharma)',
  },
};

interface StoredLocalUser extends AdminUser {
  password: string;
}

const DEFAULT_LOCAL_USERS: StoredLocalUser[] = [
  {
    id: 'admin-demo-1',
    fullName: 'Arjun Jatav',
    email: DEMO_CREDENTIALS_BY_ROLE.super_admin.email,
    organization: 'Apna PG HQ',
    role: 'super_admin',
    password: DEMO_CREDENTIALS_BY_ROLE.super_admin.password,
  },
  {
    id: 'owner-demo-1',
    fullName: 'Rajesh Sharma',
    email: DEMO_CREDENTIALS_BY_ROLE.pg_owner.email,
    organization: 'Sai Krupa Group',
    role: 'pg_owner',
    password: DEMO_CREDENTIALS_BY_ROLE.pg_owner.password,
  },
];

export function isSupabaseAuthEnabled(): boolean {
  return getSupabaseClient() !== null;
}

function parseUserRole(rawRole: unknown): UserRole {
  return rawRole === 'super_admin' ? 'super_admin' : 'pg_owner';
}

interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  organization: string;
  role: string;
}

async function mapSupabaseUser(supabase: SupabaseClient, user: User): Promise<AdminUser> {
  const { data, error } = await supabase
    .from('apna_profiles')
    .select('id, email, full_name, organization, role')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('Your account profile is not ready. Contact an administrator.');
  }

  const profile = data as SupabaseProfileRow;
  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email || user.email || '',
    organization: profile.organization,
    role: parseUserRole(profile.role),
  };
}

function mergeSeedUsers(existing: StoredLocalUser[]): StoredLocalUser[] {
  const existingEmails = new Set(existing.map(u => normalizeEmail(u.email)));
  const missingSeeds = DEFAULT_LOCAL_USERS.filter(
    seed => !existingEmails.has(normalizeEmail(seed.email)),
  );
  return missingSeeds.length > 0 ? [...existing, ...missingSeeds] : existing;
}

function readLocalUsers(): StoredLocalUser[] {
  if (typeof window === 'undefined') {
    return DEFAULT_LOCAL_USERS;
  }

  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_LOCAL_USERS));
      return DEFAULT_LOCAL_USERS;
    }
    const parsed = JSON.parse(raw) as StoredLocalUser[];
    const merged = Array.isArray(parsed) && parsed.length > 0
      ? mergeSeedUsers(parsed)
      : DEFAULT_LOCAL_USERS;

    if (merged.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return DEFAULT_LOCAL_USERS;
  }
}

function writeLocalUsers(users: StoredLocalUser[]): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }
}

function readLocalSession(): AuthSession | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.email) {
      return null;
    }
    return {
      ...parsed,
      user: {
        ...parsed.user,
        role: parseUserRole(parsed.user.role),
      },
    };
  } catch {
    return null;
  }
}

function writeLocalSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

function buildLocalSession(user: StoredLocalUser): AuthSession {
  const { password: _password, ...safeUser } = user;
  return {
    user: { ...safeUser, role: parseUserRole(safeUser.role) },
    mode: 'demo',
    signedInAt: new Date().toISOString(),
  };
}

function getRoleMismatchMessage(actualRole: UserRole): string {
  const label = ROLE_DISPLAY_LABEL[actualRole];
  return `This account is registered as ${label}. Switch account type to ${label} to sign in.`;
}

/** Resolves the active admin session from Supabase or local preview storage. */
export async function getCurrentSession(): Promise<AuthSession | null> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return readLocalSession();
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) {
      return null;
    }
    return {
      user: await mapSupabaseUser(supabase, data.session.user),
      mode: 'supabase',
      signedInAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Signs in a Super Admin or PG Owner user with email and password. */
export async function signInAdmin(input: LoginInput): Promise<AuthMutationResult> {
  const email = normalizeEmail(input.email);
  const supabase = getSupabaseClient();

  if (!supabase) {
    const users = readLocalUsers();
    const matched = users.find(
      u => normalizeEmail(u.email) === email && u.password === input.password,
    );
    if (!matched) {
      return { ok: false, error: 'Invalid email or password.' };
    }

    const actualRole = parseUserRole(matched.role);
    if (input.expectedRole && actualRole !== input.expectedRole) {
      return { ok: false, error: getRoleMismatchMessage(actualRole) };
    }

    const session = buildLocalSession(matched);
    writeLocalSession(session);
    return { ok: true, session };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });

    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Unable to sign in with those credentials.' };
    }

    const mappedUser = await mapSupabaseUser(supabase, data.user);
    if (input.expectedRole && mappedUser.role !== input.expectedRole) {
      await supabase.auth.signOut();
      return { ok: false, error: getRoleMismatchMessage(mappedUser.role) };
    }

    return {
      ok: true,
      session: {
        user: mappedUser,
        mode: 'supabase',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch {
    return { ok: false, error: 'Authentication service is unreachable right now.' };
  }
}

/** Registers a new Super Admin or PG Owner account. */
export async function signUpAdmin(input: SignupInput): Promise<AuthMutationResult> {
  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();
  const organization = input.organization.trim();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const users = readLocalUsers();
    if (users.some(u => normalizeEmail(u.email) === email)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }

    const newUser: StoredLocalUser = {
      id: `${input.role}-${Date.now()}`,
      fullName,
      email,
      organization,
      role: input.role,
      password: input.password,
    };

    writeLocalUsers([...users, newUser]);
    const session = buildLocalSession(newUser);
    writeLocalSession(session);
    return { ok: true, session };
  }

  if (input.role !== 'pg_owner') {
    return {
      ok: false,
      error: 'Super Admin accounts must be provisioned by an existing administrator.',
    };
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: fullName,
          organization,
        },
      },
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (!data.session || !data.user) {
      return {
        ok: true,
        requiresEmailConfirmation: true,
      };
    }

    return {
      ok: true,
      session: {
        user: await mapSupabaseUser(supabase, data.user),
        mode: 'supabase',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch {
    return { ok: false, error: 'Unable to create account right now. Please try again.' };
  }
}

/** Signs out the current admin session. */
export async function signOutAdmin(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    writeLocalSession(null);
    return;
  }

  try {
    await supabase.auth.signOut();
  } finally {
    writeLocalSession(null);
  }
}
