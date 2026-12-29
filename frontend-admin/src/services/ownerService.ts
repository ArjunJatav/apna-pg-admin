import { download, idempotencyHeader, request } from '@/lib/api/client';
import type {
  BathroomType,
  ComplaintStatus,
  PaymentMode,
  PgType,
  PropertyStatus,
} from '@/types/console';
import type {
  DepositType,
  ElectricityShare,
  Notice,
  Subscription,
  SubscriptionPlan,
  TenantDeposits,
  Ticket,
} from '@/types/owner';

const inProperty = (propertyId: string, path: string) => `/properties/${propertyId}${path}`;

const post = <T = void>(path: string, body?: unknown, headers?: Record<string, string>) =>
  request<T>(path, { method: 'POST', body, headers });
const patch = <T = void>(path: string, body: unknown) =>
  request<T>(path, { method: 'PATCH', body });
const remove = (path: string) => request<void>(path, { method: 'DELETE' });

export interface PropertyInput {
  name: string;
  address: string;
  city: string;
  pincode: string;
  description: string;
  pgType: PgType;
  rules: string;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  latitude: number | null;
  longitude: number | null;
}

export const createProperty = (input: PropertyInput) => post('/properties', input);
export const updateProperty = (id: string, input: PropertyInput) =>
  patch(`/properties/${id}`, input);
export const setPropertyStatus = (id: string, status: PropertyStatus) =>
  post(`/properties/${id}/${status === 'archived' ? 'archive' : 'restore'}`);

export interface BuildingInput {
  name: string;
  notes: string;
}

export const createBuilding = (propertyId: string, input: BuildingInput) =>
  post(inProperty(propertyId, '/buildings'), input);
export const updateBuilding = (propertyId: string, id: string, input: BuildingInput) =>
  patch(inProperty(propertyId, `/buildings/${id}`), input);

export interface FloorInput {
  floorNumber: number;
  name: string;
}

export const createFloor = (propertyId: string, buildingId: string, input: FloorInput) =>
  post(inProperty(propertyId, '/floors'), { buildingId, ...input });
export const updateFloor = (propertyId: string, id: string, input: FloorInput) =>
  patch(inProperty(propertyId, `/floors/${id}`), input);

export interface RoomInput {
  name: string;
  totalBeds: number;
  monthlyRent: number;
  hasAc: boolean;
  bathroomType: BathroomType;
  amenities: string[];
}

export const createRoom = (propertyId: string, floorId: string, input: RoomInput) =>
  post(inProperty(propertyId, '/rooms'), { floorId, ...input });
export const updateRoom = (propertyId: string, id: string, input: RoomInput) =>
  patch(inProperty(propertyId, `/rooms/${id}`), input);
export const deleteRoom = (propertyId: string, id: string) =>
  remove(inProperty(propertyId, `/rooms/${id}`));
export const updateBed = (
  propertyId: string,
  id: string,
  input: { monthlyRent: number; underMaintenance: boolean },
) => patch(inProperty(propertyId, `/beds/${id}`), input);

export interface TenantInput {
  fullName: string;
  phone: string;
  bedId: string;
  monthlyRent: number;
  securityDeposit: number;
  joiningDate: string;
  idType: string | null;
  idLast4: string | null;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export const createTenant = (propertyId: string, input: TenantInput) =>
  post(inProperty(propertyId, '/tenants'), input);
export const checkInTenant = (propertyId: string, id: string) =>
  post(inProperty(propertyId, `/tenants/${id}/check-in`));
export const moveOutTenant = (propertyId: string, id: string, moveOutDate: string) =>
  post(inProperty(propertyId, `/tenants/${id}/move-out`), { moveOutDate });

export const fetchDeposits = (propertyId: string) =>
  request<TenantDeposits[]>(inProperty(propertyId, '/deposits'));
export const recordDeposit = (
  propertyId: string,
  input: { tenantId: string; type: DepositType; amount: number; reason: string },
  key: string,
) => post(inProperty(propertyId, '/deposits'), input, idempotencyHeader(key));

export interface PaymentInput {
  tenantId: string;
  month: string;
  amount: number;
  lateFee?: number;
  mode: PaymentMode;
  reference: string;
  receivedOn: string;
}

export const generateInvoices = (propertyId: string, month: string) =>
  post<{ createdCount: number }>(inProperty(propertyId, '/invoices/generate'), { month });
export const recordPayment = (propertyId: string, input: PaymentInput, key: string) =>
  post(inProperty(propertyId, '/payments'), input, idempotencyHeader(key));
/** Logs the reminder and returns a WhatsApp link with the message filled in. */
export const createReminder = (propertyId: string, invoiceId: string) =>
  post<{ whatsAppUrl: string }>(inProperty(propertyId, `/invoices/${invoiceId}/remind`));

export const previewElectricity = (
  propertyId: string,
  input: { billingMonth: string; totalAmount: number },
) => post<ElectricityShare[]>(inProperty(propertyId, '/electricity-bills/preview'), input);
export const postElectricityBill = (
  propertyId: string,
  input: {
    billingMonth: string;
    totalAmount: number;
    meterReadingNote: string;
    shares: { tenantId: string; shareAmount: number }[];
  },
  key: string,
) => post(inProperty(propertyId, '/electricity-bills'), input, idempotencyHeader(key));

export interface ExpenseInput {
  category: string;
  title: string;
  amount: number;
  expenseDate: string;
}

export const createExpense = (propertyId: string, input: ExpenseInput, key: string) =>
  post(inProperty(propertyId, '/expenses'), input, idempotencyHeader(key));
export const updateExpense = (propertyId: string, id: string, input: ExpenseInput) =>
  patch(inProperty(propertyId, `/expenses/${id}`), input);
export const voidExpense = (propertyId: string, id: string) =>
  remove(inProperty(propertyId, `/expenses/${id}`));

export const updateComplaint = (
  propertyId: string,
  id: string,
  input: { status: ComplaintStatus; ownerNotes?: string },
) => patch(inProperty(propertyId, `/complaints/${id}`), input);
export const logMessage = (
  propertyId: string,
  input: { recipientPhone: string; templateName: string },
) => post(inProperty(propertyId, '/messages'), input);

export interface NoticeInput {
  title: string;
  body: string;
  isPublished: boolean;
}

export const fetchNotices = (propertyId: string) =>
  request<Notice[]>(inProperty(propertyId, '/notices'));
export const createNotice = (propertyId: string, input: NoticeInput) =>
  post(inProperty(propertyId, '/notices'), input);
export const updateNotice = (propertyId: string, id: string, input: NoticeInput) =>
  patch(inProperty(propertyId, `/notices/${id}`), input);
export const deleteNotice = (propertyId: string, id: string) =>
  remove(inProperty(propertyId, `/notices/${id}`));

export const downloadReport = (type: string, from: string, to: string) =>
  download(`/reports/${type}?from=${from}&to=${to}`, `apnapg-${type}-${from}-to-${to}.csv`);

export interface OwnerProfile {
  name: string;
  email: string | null;
  organization: string | null;
  upiId: string | null;
}

export const fetchProfile = () => request<OwnerProfile>('/me');
export const updateProfile = (input: OwnerProfile) => patch('/me', input);
export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  post('/auth/password/change', input);

export const fetchTickets = () => request<Ticket[]>('/support/tickets');
export const createTicket = (input: { subject: string; body: string }) =>
  post('/support/tickets', input);

export const fetchSubscription = () => request<Subscription>('/subscription');
export const fetchSubscriptionPlans = () => request<SubscriptionPlan[]>('/subscription/plans');
export const createSubscriptionOrder = (planCode: string) =>
  post<{ orderId: string; keyId: string; amount: number; planName: string }>(
    '/subscription/orders',
    { planCode },
  );
export const verifySubscriptionPayment = (input: {
  orderId: string;
  paymentId: string;
  signature: string;
}) => post('/subscription/verify', input);
