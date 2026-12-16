export type ThemeMode = 'light' | 'dark';

export type AdminSection =
  | 'overview'
  | 'properties'
  | 'owners'
  | 'tenants'
  | 'billing'
  | 'complaints';

export type DataSource = 'supabase' | 'demo';

export type PropertyStatus = 'active' | 'archived';
export type OwnerPlan = 'free' | 'starter' | 'pro';
export type SubscriptionStatus = 'active' | 'past_due';
export type KycStatus = 'verified' | 'pending' | 'rejected';
export type InvoiceStatus = 'paid' | 'partial' | 'overdue';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved';
export type WhatsAppDeliveryStatus = 'delivered' | 'sent' | 'failed';

export type StatusTone = 'paid' | 'dueSoon' | 'overdue';

export interface AdminProperty {
  id: string;
  name: string;
  ownerName: string;
  city: string;
  totalBeds: number;
  occupiedBeds: number;
  monthlyRevenue: number;
  status: PropertyStatus;
}

export interface AdminOwner {
  id: string;
  name: string;
  phone: string;
  propertiesCount: number;
  totalBeds: number;
  plan: OwnerPlan;
  subscriptionStatus: SubscriptionStatus;
}

export interface AdminTenant {
  id: string;
  name: string;
  phone: string;
  propertyName: string;
  roomBed: string;
  monthlyRent: number;
  kycStatus: KycStatus;
  idMasked: string;
}

export interface AdminInvoice {
  id: string;
  tenantName: string;
  propertyName: string;
  billingMonth: string;
  rent: number;
  electricity: number;
  mess: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
}

export interface AdminComplaint {
  id: string;
  propertyName: string;
  tenantName: string;
  title: string;
  category: string;
  status: ComplaintStatus;
  createdAt: string;
}

export interface AdminWhatsAppLog {
  id: string;
  recipientPhone: string;
  templateName: string;
  propertyName: string;
  status: WhatsAppDeliveryStatus;
  createdAt: string;
}

export interface AdminDataset {
  source: DataSource;
  properties: AdminProperty[];
  owners: AdminOwner[];
  tenants: AdminTenant[];
  invoices: AdminInvoice[];
  complaints: AdminComplaint[];
  whatsAppLogs: AdminWhatsAppLog[];
}

export interface AdminMetrics {
  activePropertiesCount: number;
  ownersCount: number;
  totalBeds: number;
  occupiedBeds: number;
  occupancyPct: number;
  mrr: number;
  pendingDue: number;
  openComplaintsCount: number;
}
