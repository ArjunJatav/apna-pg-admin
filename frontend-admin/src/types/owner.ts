import type { SubscriptionStatus } from './console';

export type DepositType = 'deposit' | 'refund' | 'deduction';

export interface DepositTransaction {
  id: string;
  type: DepositType;
  amount: number;
  reason: string;
  date: string;
}

export interface TenantDeposits {
  tenantId: string;
  tenantName: string;
  roomName: string;
  transactions: DepositTransaction[];
}

export interface ElectricityShare {
  tenantId: string;
  tenantName: string;
  roomName: string;
  shareAmount: number;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  isPublished: boolean;
  createdAt: string;
}

export interface SubscriptionPlan {
  code: string;
  name: string;
  monthlyPrice: number;
  /** Null means unlimited. */
  bedLimit: number | null;
  features: string[];
}

export interface Subscription {
  planCode: string;
  planName: string;
  monthlyPrice: number;
  status: SubscriptionStatus;
  bedLimit: number | null;
  bedsUsed: number;
  currentPeriodEnd: string | null;
  canPayOnline: boolean;
  payments: { id: string; planName: string; amount: number; status: string; paidAt: string }[];
}

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface Ticket {
  id: string;
  subject: string;
  body: string;
  status: TicketStatus;
  replyNote: string | null;
  createdAt: string;
}
