export type ThemeMode = 'light' | 'dark';
export type StatusTone = 'paid' | 'dueSoon' | 'overdue';

export type PropertyStatus = 'active' | 'archived';
export type PgType = 'boys' | 'girls' | 'co_living';
export type BathroomType = 'attached' | 'common';
export type BedStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';
export type TenantStatus = 'upcoming' | 'active' | 'inactive';
export type KycStatus = 'verified' | 'pending' | 'rejected';
export type PaymentMode = 'cash' | 'upi' | 'bank';
export type InvoiceStatus = 'pending' | 'paid' | 'partial' | 'overdue';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'cancelled';
export type AccountStatus = 'active' | 'suspended';

export interface Property {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  city: string;
  address: string;
  pincode: string;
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

export interface Building {
  id: string;
  propertyId: string;
  name: string;
  notes: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  floorNumber: number;
  name: string;
}

export interface Room {
  id: string;
  floorId: string;
  roomNumber: string;
  bedCount: number;
  bathroomType: BathroomType;
  hasAc: boolean;
  monthlyRent: number;
  amenities: string[];
}

export interface Bed {
  id: string;
  roomId: string;
  bedNumber: string;
  monthlyRent: number;
  status: BedStatus;
}

export interface Owner {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  accountStatus: AccountStatus;
  propertiesCount: number;
  totalBeds: number;
  plan: string;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: string | null;
}

export interface Tenant {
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

export interface Invoice {
  id: string;
  propertyId: string;
  tenantId: string;
  tenantName: string;
  propertyName: string;
  billingMonth: string;
  rent: number;
  electricity: number;
  mess: number;
  lateFee: number;
  paidAmount: number;
  balanceDue: number;
  dueDate: string;
  status: InvoiceStatus;
}

export interface Payment {
  id: string;
  invoiceId: string;
  propertyId: string;
  amount: number;
  method: PaymentMode;
  reference: string | null;
  receiptNumber: string;
  receivedAt: string;
}

export interface Expense {
  id: string;
  propertyId: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  status: 'active' | 'voided';
  voidedAt: string | null;
}

export interface Complaint {
  id: string;
  propertyId: string;
  propertyName: string;
  tenantName: string;
  title: string;
  description: string;
  category: string;
  photoUrl: string | null;
  ownerNotes: string | null;
  status: ComplaintStatus;
  createdAt: string;
}

export interface MessageLog {
  id: string;
  propertyId: string;
  recipientPhone: string;
  templateName: string;
  propertyName: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  propertyId: string;
  title: string;
  details: string;
  occurredAt: string;
}

/** Everything the console shows: one owner's data, or the whole platform. */
export interface Dataset {
  properties: Property[];
  owners: Owner[];
  buildings: Building[];
  floors: Floor[];
  rooms: Room[];
  beds: Bed[];
  tenants: Tenant[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  complaints: Complaint[];
  whatsAppLogs: MessageLog[];
  activities: Activity[];
}
