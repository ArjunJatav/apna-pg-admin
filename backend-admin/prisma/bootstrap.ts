/**
 * The only rows Apna PG needs before anyone signs up: its plans and the first
 * super admin. It adds no properties or people, and running it again changes
 * nothing that already exists.
 */
import { AdminRole, PrismaClient } from '@prisma/client';
import { authenticator } from 'otplib';
import {
  hashPassword,
  isStrongPassword,
  PASSWORD_RULE_MESSAGE,
} from '../src/common/utils/password.util';

const prisma = new PrismaClient();

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    monthlyPrice: 0,
    bedLimit: 10,
    features: ['Up to 10 beds', 'Rent and dues', 'Tenant invites', 'Complaints and notices'],
  },
  {
    code: 'starter',
    name: 'Starter',
    monthlyPrice: 499,
    bedLimit: 30,
    features: ['Up to 30 beds', 'Everything in Free'],
  },
  {
    code: 'pro',
    name: 'Pro',
    monthlyPrice: 999,
    bedLimit: 100,
    features: ['Up to 100 beds', 'Everything in Starter'],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    monthlyPrice: 1999,
    bedLimit: null,
    features: ['Unlimited beds', 'Everything in Pro'],
  },
];

async function createFirstAdmin(): Promise<string> {
  if ((await prisma.adminUser.count()) > 0) return 'Super admin already exists.';

  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '';
  if (!email) throw new Error('Set BOOTSTRAP_ADMIN_EMAIL in .env');
  if (!isStrongPassword(password)) {
    throw new Error(`BOOTSTRAP_ADMIN_PASSWORD: ${PASSWORD_RULE_MESSAGE}`);
  }

  const totpSecret = authenticator.generateSecret();
  await prisma.adminUser.create({
    data: {
      name: process.env.BOOTSTRAP_ADMIN_NAME || 'Super Admin',
      email,
      passwordHash: await hashPassword(password),
      role: AdminRole.super_admin,
      totpSecret,
    },
  });
  return [
    `Super admin created: ${email} (password: BOOTSTRAP_ADMIN_PASSWORD in .env).`,
    `Add this key to an authenticator app for 2FA; it is not shown again: ${totpSecret}`,
  ].join('\n');
}

async function main(): Promise<void> {
  for (const plan of PLANS) {
    await prisma.saasPlan.upsert({ where: { code: plan.code }, update: {}, create: plan });
  }
  console.log(await createFirstAdmin());
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
