import { download, request } from '@/lib/api/client';
import type { AdminRole } from '@/types/auth';
import type { AccountStatus, KycStatus, PropertyStatus, SubscriptionStatus } from '@/types/console';
import type { TicketStatus } from '@/types/owner';
import type {
  AdminMember,
  AppRole,
  AppUser,
  AuditEntry,
  Broadcast,
  OwnerSubscription,
  Page,
  PlatformStats,
  PlatformTicket,
  SaasPlan,
  SubscriptionPayment,
} from '@/types/platform';

const get = <T>(path: string) => request<T>(`/admin${path}`);
const send = <T = void>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
) => request<T>(`/admin${path}`, { method, body });

export const fetchStats = () => get<PlatformStats>('/stats');

export function fetchUsers(filters: {
  search: string;
  role: AppRole | '';
  status: AccountStatus | '';
  page: number;
}): Promise<Page<AppUser>> {
  const query = new URLSearchParams({ page: String(filters.page), limit: '20' });
  if (filters.search) query.set('search', filters.search);
  if (filters.role) query.set('role', filters.role);
  if (filters.status) query.set('status', filters.status);
  return get(`/users?${query}`);
}

export const setUserStatus = (id: string, status: AccountStatus) =>
  send('PATCH', `/users/${id}`, { status });
export const revokeUserSessions = (id: string) =>
  send<{ revoked: number }>('POST', `/users/${id}/revoke-sessions`);
export const exportUser = (id: string) =>
  download(`/admin/users/${id}/export`, `apnapg-user-${id}.json`);
export const deleteUser = (id: string) => send('DELETE', `/users/${id}`);

export const setPropertyStatus = (id: string, status: PropertyStatus) =>
  send('PATCH', `/properties/${id}`, { status });
export const setTenantKyc = (id: string, status: KycStatus, reason?: string) =>
  send('PATCH', `/tenants/${id}/kyc`, { status, reason });

export interface PlanInput {
  code: string;
  name: string;
  monthlyPrice: number;
  bedLimit: number | null;
  features: string[];
  isActive: boolean;
}

export const fetchPlans = () => get<SaasPlan[]>('/saas-plans');
export const createPlan = (input: PlanInput) => send('POST', '/saas-plans', input);
export const updatePlan = (id: string, input: PlanInput) => send('PUT', `/saas-plans/${id}`, input);

export const fetchSubscriptions = () => get<OwnerSubscription[]>('/subscriptions');
export const extendSubscription = (ownerId: string, input: { planId: string; months: number }) =>
  send('POST', `/subscriptions/${ownerId}/extend`, input);
export const setSubscriptionStatus = (ownerId: string, status: SubscriptionStatus) =>
  send('PATCH', `/subscriptions/${ownerId}`, { status });

export const fetchPayments = () => get<SubscriptionPayment[]>('/payments');
export const recordRefund = (id: string, note: string) =>
  send('POST', `/payments/${id}/refund`, { note });

export const fetchBroadcasts = () => get<Broadcast[]>('/broadcasts');
export const sendBroadcast = (input: {
  title: string;
  body: string;
  targetRole?: AppRole;
  targetCity: string;
}) => send('POST', '/broadcasts', input);

export const fetchTickets = () => get<PlatformTicket[]>('/tickets');
export const updateTicket = (id: string, input: { status: TicketStatus; replyNote: string }) =>
  send('PATCH', `/tickets/${id}`, input);

export const saveBanner = (maintenanceBanner: string) =>
  send('PUT', '/settings', { maintenanceBanner });

export const fetchAdmins = () => get<AdminMember[]>('/admins');
export const createAdmin = (input: {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
}) => send<{ admin: AdminMember; totpSecret: string }>('POST', '/admins', input);
export const setAdminActive = (id: string, isActive: boolean) =>
  send('PATCH', `/admins/${id}`, { isActive });

export const fetchAuditLog = (page: number) =>
  get<Page<AuditEntry>>(`/audit-logs?page=${page}&limit=20`);

export const downloadReport = (type: string, from: string, to: string) =>
  download(`/admin/reports/${type}?from=${from}&to=${to}`, `apnapg-${type}-${from}-to-${to}.csv`);
