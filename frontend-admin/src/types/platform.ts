import type { AdminRole } from './auth';
import type { AccountStatus, SubscriptionStatus } from './console';
import type { SubscriptionPlan, Ticket } from './owner';

export type AppRole = 'owner' | 'tenant';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AppUser {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: AppRole | null;
  organization: string | null;
  status: AccountStatus;
  createdAt: string;
}

export interface SaasPlan extends SubscriptionPlan {
  id: string;
  isActive: boolean;
  _count: { subscriptions: number };
}

interface PersonRef {
  id: string;
  name: string;
  phone: string;
}

export interface OwnerSubscription {
  id: string;
  ownerId: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  owner: PersonRef;
  plan: { name: string; monthlyPrice: number };
}

export interface SubscriptionPayment {
  id: string;
  amount: number;
  status: 'pending' | 'paid' | 'refunded';
  refundNote: string | null;
  createdAt: string;
  paidAt: string | null;
  owner: PersonRef;
  plan: { name: string };
}

export interface Broadcast {
  id: string;
  title: string;
  body: string;
  targetRole: AppRole | null;
  targetCity: string | null;
  deliveryCount: number;
  createdAt: string;
  admin: { name: string } | null;
}

export interface PlatformTicket extends Ticket {
  user: PersonRef & { role: AppRole | null };
  assignedAdmin: { id: string; name: string } | null;
}

export interface AdminMember {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface AuditEntry {
  id: string;
  summary: string;
  actorName: string;
  createdAt: string;
}

export interface PlatformStats {
  owners: number;
  suspendedOwners: number;
  tenantAccounts: number;
  openTickets: number;
  subscriptionRevenueThisMonth: number;
  ownerSignups: { date: string; count: number }[];
}
