export type ThemeMode = 'light' | 'dark';

export type AdminSection =
  | 'overview'
  | 'properties'
  | 'inventory'
  | 'owners'
  | 'tenants'
  | 'billing'
  | 'expenses'
  | 'complaints';

export type DataSource = 'supabase' | 'demo';

export type PropertyStatus = 'active' | 'archived';
export type PgType = 'boys' | 'girls' | 'co_living';
export type RoomType = 'single' | 'double' | 'triple' | 'four';
export type BathroomType = 'attached' | 'common';
export type MaintenanceStatus = 'ready' | 'maintenance';
export type BedStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';
export type TenantStatus = 'upcoming' | 'active' | 'inactive';
export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer';
export type OwnerPlan = 'free' | 'starter' | 'pro';
export type SubscriptionStatus = 'active' | 'past_due';
export type KycStatus = 'verified' | 'pending' | 'rejected';
export type InvoiceStatus = 'due' | 'paid' | 'partial' | 'overdue';
export type ExpenseStatus = 'active' | 'voided';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved';
export type WhatsAppDeliveryStatus = 'delivered' | 'sent' | 'failed';

export type StatusTone = 'paid' | 'dueSoon' | 'overdue';

export interface AdminProperty {
  id: string;
  ownerId?: string;
  name: string;
  ownerName: string;
  city: string;
  address: string;
  description: string;
  pgType: PgType;
  rules: string;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  latitude: number | null;
  longitude: number | null;
  totalBeds: number;
  occupiedBeds: number;
  monthlyRevenue: number;
  status: PropertyStatus;
}

export interface AdminBuilding {
  id: string;
  propertyId: string;
  name: string;
  notes: string;
}

export interface AdminFloor {
  id: string;
  buildingId: string;
  floorNumber: number;
  name: string;
}

export interface AdminRoom {
  id: string;
  floorId: string;
  roomNumber: string;
  roomType: RoomType;
  bathroomType: BathroomType;
  hasAc: boolean;
  monthlyRent: number;
  amenities: string[];
  maintenanceStatus: MaintenanceStatus;
}

export interface AdminBed {
  id: string;
  roomId: string;
  bedNumber: string;
  monthlyRent: number;
  status: BedStatus;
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
  propertyId: string;
  bedId: string | null;
  name: string;
  phone: string;
  propertyName: string;
  roomBed: string;
  monthlyRent: number;
  status: TenantStatus;
  checkInDate: string;
  checkOutDate: string | null;
  kycStatus: KycStatus;
  idMasked: string;
}

export interface AdminExpense {
  id: string;
  propertyId: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  status: ExpenseStatus;
  voidedAt: string | null;
  voidedBy: string | null;
}

export interface AdminPayment {
  id: string;
  invoiceId: string;
  propertyId: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  receivedAt: string;
  recordedBy: string;
}

export interface AdminActivity {
  id: string;
  propertyId: string;
  title: string;
  details: string;
  occurredAt: string;
}

export interface AdminInvoice {
  id: string;
  propertyId: string;
  tenantId: string;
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
  propertyId: string;
  propertyName: string;
  tenantName: string;
  title: string;
  category: string;
  status: ComplaintStatus;
  createdAt: string;
}

export interface AdminWhatsAppLog {
  id: string;
  propertyId: string;
  recipientPhone: string;
  templateName: string;
  propertyName: string;
  status: WhatsAppDeliveryStatus;
  createdAt: string;
}

export interface AdminDataset {
  source: DataSource;
  properties: AdminProperty[];
  buildings: AdminBuilding[];
  floors: AdminFloor[];
  rooms: AdminRoom[];
  beds: AdminBed[];
  owners: AdminOwner[];
  tenants: AdminTenant[];
  invoices: AdminInvoice[];
  payments: AdminPayment[];
  expenses: AdminExpense[];
  complaints: AdminComplaint[];
  whatsAppLogs: AdminWhatsAppLog[];
  activities: AdminActivity[];
}

export interface AdminMetrics {
  activePropertiesCount: number;
  totalBuildings: number;
  totalRooms: number;
  ownersCount: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyPct: number;
  activeTenantsCount: number;
  mrr: number;
  monthlyRentCollected: number;
  pendingDue: number;
  totalExpenses: number;
  monthlyProfit: number;
  upcomingCheckIns: number;
  upcomingCheckOuts: number;
  openComplaintsCount: number;
}
