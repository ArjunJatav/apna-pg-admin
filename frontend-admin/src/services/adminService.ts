import { ADMIN_DEMO_DATA } from '@/data/fixtures/adminDemoData';
import type {
  NewBedInput,
  NewBuildingInput,
  NewExpenseInput,
  NewFloorInput,
  NewPropertyInput,
  NewPaymentInput,
  NewRoomInput,
  NewTenantInput,
  NewWhatsAppLogInput,
  UpdateBedInput,
  UpdateBuildingInput,
  UpdateExpenseInput,
  UpdateFloorInput,
  UpdatePropertyInput,
  UpdateRoomInput,
} from '@/domain/adminReducer';
import { getSupabaseClient } from '@/lib/supabase/client';
import type {
  AdminDataset,
  AdminBed,
  AdminBuilding,
  AdminExpense,
  AdminFloor,
  AdminInvoice,
  AdminOwner,
  AdminPayment,
  AdminProperty,
  AdminRoom,
  AdminTenant,
  AdminWhatsAppLog,
} from '@/types/admin';
import type { AdminUser } from '@/types/auth';

interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  organization: string;
  phone: string;
  role: 'super_admin' | 'pg_owner';
  plan: 'free' | 'starter' | 'pro';
  subscription_status: 'active' | 'past_due';
}

interface SupabasePropertyRow {
  id: string;
  owner_id: string;
  name: string;
  city: string;
  address: string;
  description: string;
  pg_type: 'boys' | 'girls' | 'co_living';
  rules: string;
  check_in_time: string;
  check_out_time: string;
  amenities: string[];
  latitude: number | string | null;
  longitude: number | string | null;
  total_beds: number;
  occupied_beds: number;
  monthly_revenue: number | string;
  status: 'active' | 'archived';
}

interface SupabaseTenantRow {
  id: string;
  property_id: string;
  bed_id: string | null;
  name: string;
  phone: string;
  room_bed: string;
  monthly_rent: number | string;
  kyc_status: 'verified' | 'pending' | 'rejected';
  id_masked: string;
  status: 'upcoming' | 'active' | 'inactive';
  check_in_date: string;
  check_out_date: string | null;
}

interface SupabaseBuildingRow {
  id: string;
  property_id: string;
  name: string;
  notes: string;
}

interface SupabaseFloorRow {
  id: string;
  building_id: string;
  floor_number: number;
  name: string;
}

interface SupabaseRoomRow {
  id: string;
  floor_id: string;
  room_number: string;
  room_type: 'single' | 'double' | 'triple' | 'four';
  bathroom_type: 'attached' | 'common';
  has_ac: boolean;
  monthly_rent: number | string;
  amenities: string[];
  maintenance_status: 'ready' | 'maintenance';
}

interface SupabaseBedRow {
  id: string;
  room_id: string;
  bed_number: string;
  monthly_rent: number | string;
  status: 'available' | 'reserved' | 'occupied' | 'maintenance';
}

interface SupabaseInvoiceRow {
  id: string;
  property_id: string;
  tenant_id: string;
  billing_month: string;
  rent: number | string;
  electricity: number | string;
  mess: number | string;
  paid_amount: number | string;
  balance_due: number | string;
  status: 'due' | 'paid' | 'partial' | 'overdue';
}

interface SupabasePaymentRow {
  id: string;
  invoice_id: string;
  property_id: string;
  amount: number | string;
  payment_method: 'cash' | 'upi' | 'bank_transfer';
  reference: string;
  received_at: string;
  recorded_by: string;
}

interface SupabaseExpenseRow {
  id: string;
  property_id: string;
  category: string;
  description: string;
  amount: number | string;
  expense_date: string;
  status: 'active' | 'voided';
  voided_at: string | null;
  voided_by: string | null;
}

interface SupabaseComplaintRow {
  id: string;
  property_id: string;
  tenant_id: string | null;
  title: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved';
  created_at: string;
}

interface SupabaseWhatsAppLogRow {
  id: string;
  property_id: string;
  recipient_phone: string;
  template_name: string;
  status: 'delivered' | 'sent' | 'failed';
  created_at: string;
}

function requireSupabase() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

function throwQueryError(error: { message: string } | null): void {
  if (error) {
    throw new Error(error.message);
  }
}

function requireWrittenRow(data: unknown, label: string): void {
  if (!data) {
    throw new Error(`No ${label} was changed. Check that the record exists and your role allows it.`);
  }
}

function asNumber(value: number | string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error('Supabase returned an invalid numeric value.');
  }
  return parsed;
}

function withNewOwnerStarterProperty(dataset: AdminDataset, user?: AdminUser | null): AdminDataset {
  if (!user || user.role !== 'pg_owner') {
    return dataset;
  }

  const normalizedName = user.fullName.trim().toLowerCase();
  const hasExistingProperties = dataset.properties.some(
    property => property.ownerName.trim().toLowerCase() === normalizedName,
  );

  if (hasExistingProperties) {
    return dataset;
  }

  return {
    ...dataset,
    properties: [
      ...dataset.properties,
      {
        id: `prop-owner-${user.id}`,
        name: user.organization || `${user.fullName} PG`,
        ownerId: user.id,
        ownerName: user.fullName,
        city: 'Bengaluru',
        address: '',
        description: '',
        pgType: 'co_living',
        rules: '',
        checkInTime: '12:00',
        checkOutTime: '10:00',
        amenities: [],
        latitude: null,
        longitude: null,
        totalBeds: 0,
        occupiedBeds: 0,
        monthlyRevenue: 0,
        status: 'active',
      },
    ],
  };
}

function requireRecord<T>(records: Map<string, T>, id: string, label: string): T {
  const record = records.get(id);
  if (!record) {
    throw new Error(`Could not find ${label} ${id} while mapping Supabase data.`);
  }
  return record;
}

/**
 * Loads all role-visible admin data from Supabase when configured.
 * The local fixture is used only when Supabase credentials are absent.
 */
export async function fetchAdminDataset(user?: AdminUser | null): Promise<AdminDataset> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return withNewOwnerStarterProperty(ADMIN_DEMO_DATA, user);
  }

  const [
    profilesResult,
    propertiesResult,
    buildingsResult,
    floorsResult,
    roomsResult,
    bedsResult,
    tenantsResult,
    invoicesResult,
    paymentsResult,
    expensesResult,
    complaintsResult,
    whatsAppResult,
  ] = await Promise.all([
    supabase
      .from('apna_profiles')
      .select('id, email, full_name, organization, phone, role, plan, subscription_status'),
    supabase
      .from('apna_properties')
      .select('id, owner_id, name, city, address, description, pg_type, rules, check_in_time, check_out_time, amenities, latitude, longitude, total_beds, occupied_beds, monthly_revenue, status'),
    supabase.from('apna_buildings').select('id, property_id, name, notes'),
    supabase.from('apna_floors').select('id, building_id, floor_number, name'),
    supabase
      .from('apna_rooms')
      .select('id, floor_id, room_number, room_type, bathroom_type, has_ac, monthly_rent, amenities, maintenance_status'),
    supabase.from('apna_beds').select('id, room_id, bed_number, monthly_rent, status'),
    supabase
      .from('apna_tenants')
      .select('id, property_id, bed_id, name, phone, room_bed, monthly_rent, kyc_status, id_masked, status, check_in_date, check_out_date'),
    supabase
      .from('apna_invoices')
      .select(
        'id, property_id, tenant_id, billing_month, rent, electricity, mess, paid_amount, balance_due, status',
      ),
    supabase
      .from('apna_payments')
      .select('id, invoice_id, property_id, amount, payment_method, reference, received_at, recorded_by'),
    supabase
      .from('apna_expenses')
      .select('id, property_id, category, description, amount, expense_date, status, voided_at, voided_by'),
    supabase
      .from('apna_complaints')
      .select('id, property_id, tenant_id, title, category, status, created_at'),
    supabase
      .from('apna_whatsapp_logs')
      .select('id, property_id, recipient_phone, template_name, status, created_at'),
  ]);

  throwQueryError(profilesResult.error);
  throwQueryError(propertiesResult.error);
  throwQueryError(buildingsResult.error);
  throwQueryError(floorsResult.error);
  throwQueryError(roomsResult.error);
  throwQueryError(bedsResult.error);
  throwQueryError(tenantsResult.error);
  throwQueryError(invoicesResult.error);
  throwQueryError(paymentsResult.error);
  throwQueryError(expensesResult.error);
  throwQueryError(complaintsResult.error);
  throwQueryError(whatsAppResult.error);

  const profiles = (profilesResult.data ?? []) as SupabaseProfileRow[];
  const propertyRows = (propertiesResult.data ?? []) as SupabasePropertyRow[];
  const tenantRows = (tenantsResult.data ?? []) as SupabaseTenantRow[];
  const invoiceRows = (invoicesResult.data ?? []) as SupabaseInvoiceRow[];
  const complaintRows = (complaintsResult.data ?? []) as SupabaseComplaintRow[];
  const whatsAppRows = (whatsAppResult.data ?? []) as SupabaseWhatsAppLogRow[];

  const profileById = new Map(profiles.map(profile => [profile.id, profile]));
  const buildingRows = (buildingsResult.data ?? []) as SupabaseBuildingRow[];
  const floorRows = (floorsResult.data ?? []) as SupabaseFloorRow[];
  const roomRows = (roomsResult.data ?? []) as SupabaseRoomRow[];
  const bedRows = (bedsResult.data ?? []) as SupabaseBedRow[];
  const propertyById = new Map<string, AdminProperty>();
  const properties: AdminProperty[] = propertyRows.map(row => {
    const owner = requireRecord(profileById, row.owner_id, 'property owner');
    const property: AdminProperty = {
      id: row.id,
      ownerId: row.owner_id,
      name: row.name,
      ownerName: owner.full_name,
      city: row.city,
      address: row.address,
      description: row.description,
      pgType: row.pg_type,
      rules: row.rules,
      checkInTime: row.check_in_time.slice(0, 5),
      checkOutTime: row.check_out_time.slice(0, 5),
      amenities: row.amenities,
      latitude: row.latitude === null ? null : asNumber(row.latitude),
      longitude: row.longitude === null ? null : asNumber(row.longitude),
      totalBeds: row.total_beds,
      occupiedBeds: row.occupied_beds,
      monthlyRevenue: asNumber(row.monthly_revenue),
      status: row.status,
    };
    propertyById.set(property.id, property);
    return property;
  });

  const buildings: AdminBuilding[] = buildingRows.map(row => ({
    id: row.id,
    propertyId: row.property_id,
    name: row.name,
    notes: row.notes,
  }));
  const floors: AdminFloor[] = floorRows.map(row => ({
    id: row.id,
    buildingId: row.building_id,
    floorNumber: row.floor_number,
    name: row.name,
  }));
  const rooms: AdminRoom[] = roomRows.map(row => ({
    id: row.id,
    floorId: row.floor_id,
    roomNumber: row.room_number,
    roomType: row.room_type,
    bathroomType: row.bathroom_type,
    hasAc: row.has_ac,
    monthlyRent: asNumber(row.monthly_rent),
    amenities: row.amenities,
    maintenanceStatus: row.maintenance_status,
  }));
  const beds: AdminBed[] = bedRows.map(row => ({
    id: row.id,
    roomId: row.room_id,
    bedNumber: row.bed_number,
    monthlyRent: asNumber(row.monthly_rent),
    status: row.status,
  }));

  const tenantsById = new Map<string, AdminTenant>();
  const tenants: AdminTenant[] = tenantRows.map(row => {
    const property = requireRecord(propertyById, row.property_id, 'tenant property');
    const tenant: AdminTenant = {
      id: row.id,
      propertyId: row.property_id,
      bedId: row.bed_id,
      name: row.name,
      phone: row.phone,
      propertyName: property.name,
      roomBed: row.room_bed,
      monthlyRent: asNumber(row.monthly_rent),
      status: row.status,
      checkInDate: row.check_in_date,
      checkOutDate: row.check_out_date,
      kycStatus: row.kyc_status,
      idMasked: row.id_masked,
    };
    tenantsById.set(tenant.id, tenant);
    return tenant;
  });

  const invoices: AdminInvoice[] = invoiceRows.map(row => {
    const property = requireRecord(propertyById, row.property_id, 'invoice property');
    const tenant = requireRecord(tenantsById, row.tenant_id, 'invoice tenant');
    return {
      id: row.id,
      propertyId: property.id,
      tenantId: tenant.id,
      tenantName: tenant.name,
      propertyName: property.name,
      billingMonth: row.billing_month,
      rent: asNumber(row.rent),
      electricity: asNumber(row.electricity),
      mess: asNumber(row.mess),
      paidAmount: asNumber(row.paid_amount),
      balanceDue: asNumber(row.balance_due),
      status: row.status,
    };
  });

  const paymentRows = (paymentsResult.data ?? []) as SupabasePaymentRow[];
  const payments: AdminPayment[] = paymentRows.map(row => ({
    id: row.id,
    invoiceId: row.invoice_id,
    propertyId: row.property_id,
    amount: asNumber(row.amount),
    method: row.payment_method,
    reference: row.reference,
    receivedAt: row.received_at,
    recordedBy: profileById.get(row.recorded_by)?.full_name ?? 'Admin',
  }));
  const expenseRows = (expensesResult.data ?? []) as SupabaseExpenseRow[];
  const expenses: AdminExpense[] = expenseRows.map(row => ({
    id: row.id,
    propertyId: row.property_id,
    category: row.category,
    description: row.description,
    amount: asNumber(row.amount),
    expenseDate: row.expense_date,
    status: row.status,
    voidedAt: row.voided_at,
    voidedBy: row.voided_by ? profileById.get(row.voided_by)?.full_name ?? 'Admin' : null,
  }));

  const complaints = complaintRows.map(row => {
    const property = requireRecord(propertyById, row.property_id, 'complaint property');
    const tenant = row.tenant_id ? tenantsById.get(row.tenant_id) : undefined;
    return {
      id: row.id,
      propertyId: property.id,
      propertyName: property.name,
      tenantName: tenant?.name ?? '—',
      title: row.title,
      category: row.category,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  const whatsAppLogs: AdminWhatsAppLog[] = whatsAppRows.map(row => {
    const property = requireRecord(propertyById, row.property_id, 'WhatsApp log property');
    return {
      id: row.id,
      propertyId: row.property_id,
      recipientPhone: row.recipient_phone,
      templateName: row.template_name,
      propertyName: property.name,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  const owners: AdminOwner[] = profiles
    .filter(profile => profile.role === 'pg_owner')
    .map(profile => {
      const ownerProperties = properties.filter(property => property.ownerId === profile.id);
      return {
        id: profile.id,
        name: profile.full_name,
        phone: profile.phone,
        propertiesCount: ownerProperties.length,
        totalBeds: ownerProperties.reduce((total, property) => total + property.totalBeds, 0),
        plan: profile.plan,
        subscriptionStatus: profile.subscription_status,
      };
    });

  return {
    source: 'supabase',
    properties,
    buildings,
    floors,
    rooms,
    beds,
    owners,
    tenants,
    invoices,
    payments,
    expenses,
    complaints,
    whatsAppLogs,
    activities: [
      ...payments.map(payment => ({
        id: `payment-${payment.id}`,
        propertyId: payment.propertyId,
        title: 'Rent payment received',
        details: `${payment.recordedBy} · ${payment.method}`,
        occurredAt: payment.receivedAt,
      })),
      ...complaints.map(complaint => ({
        id: `complaint-${complaint.id}`,
        propertyId: complaint.propertyId,
        title: 'Complaint reported',
        details: `${complaint.title} · ${complaint.propertyName}`,
        occurredAt: complaint.createdAt,
      })),
      ...expenses.map(expense => ({
        id: `expense-${expense.id}`,
        propertyId: expense.propertyId,
        title: expense.status === 'voided' ? 'Expense voided' : 'Expense recorded',
        details: `${expense.category} · ${expense.description}`,
        occurredAt: expense.voidedAt ?? expense.expenseDate,
      })),
    ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
  };
}

export async function createProperty(
  user: AdminUser,
  payload: NewPropertyInput,
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_properties')
    .insert({
      owner_id: user.id,
      name: payload.name,
      city: payload.city,
      address: payload.address,
      description: payload.description,
      pg_type: payload.pgType,
      rules: payload.rules,
      check_in_time: payload.checkInTime,
      check_out_time: payload.checkOutTime,
      amenities: payload.amenities,
      latitude: payload.latitude,
      longitude: payload.longitude,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'property');
}

export async function updateProperty(id: string, payload: UpdatePropertyInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_properties')
    .update({
      name: payload.name,
      city: payload.city,
      address: payload.address,
      description: payload.description,
      pg_type: payload.pgType,
      rules: payload.rules,
      check_in_time: payload.checkInTime,
      check_out_time: payload.checkOutTime,
      amenities: payload.amenities,
      latitude: payload.latitude,
      longitude: payload.longitude,
    })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'property details');
}

export async function setPropertyStatus(id: string, status: 'active' | 'archived'): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_properties')
    .update({ status })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'property');
}

export async function createTenant(payload: NewTenantInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_tenants')
    .insert({
      property_id: payload.propertyId,
      bed_id: payload.bedId,
      name: payload.name,
      phone: payload.phone,
      room_bed: payload.roomBed,
      monthly_rent: payload.monthlyRent,
      status: payload.status,
      check_in_date: payload.checkInDate,
      check_out_date: payload.checkOutDate,
      id_masked: payload.idMasked,
      kyc_status: 'pending',
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'tenant');
}

export async function createBuilding(payload: NewBuildingInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_buildings')
    .insert({
      property_id: payload.propertyId,
      name: payload.name,
      notes: payload.notes,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'building');
}

export async function updateBuilding(payload: UpdateBuildingInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_buildings')
    .update({ name: payload.name, notes: payload.notes })
    .eq('id', payload.id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'building');
}

export async function createFloor(payload: NewFloorInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_floors')
    .insert({
      building_id: payload.buildingId,
      floor_number: payload.floorNumber,
      name: payload.name,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'floor');
}

export async function updateFloor(payload: UpdateFloorInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_floors')
    .update({ floor_number: payload.floorNumber, name: payload.name })
    .eq('id', payload.id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'floor');
}

export async function createRoom(payload: NewRoomInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_rooms')
    .insert({
      floor_id: payload.floorId,
      room_number: payload.roomNumber,
      room_type: payload.roomType,
      bathroom_type: payload.bathroomType,
      has_ac: payload.hasAc,
      monthly_rent: payload.monthlyRent,
      amenities: payload.amenities,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'room');
}

export async function updateRoom(payload: UpdateRoomInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_rooms')
    .update({
      room_number: payload.roomNumber,
      room_type: payload.roomType,
      bathroom_type: payload.bathroomType,
      has_ac: payload.hasAc,
      monthly_rent: payload.monthlyRent,
      amenities: payload.amenities,
    })
    .eq('id', payload.id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'room details');
}

export async function createBed(payload: NewBedInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_beds')
    .insert({
      room_id: payload.roomId,
      bed_number: payload.bedNumber,
      monthly_rent: payload.monthlyRent,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'bed');
}

export async function createExpense(payload: NewExpenseInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_expenses')
    .insert({
      property_id: payload.propertyId,
      category: payload.category,
      description: payload.description,
      amount: payload.amount,
      expense_date: payload.expenseDate,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'expense');
}

export async function updateExpense(payload: UpdateExpenseInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_expenses')
    .update({
      property_id: payload.propertyId,
      category: payload.category,
      description: payload.description,
      amount: payload.amount,
      expense_date: payload.expenseDate,
    })
    .eq('id', payload.id)
    .eq('status', 'active')
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'expense');
}

export async function voidExpense(
  id: string,
  userId: string,
  voidedAt: string,
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_expenses')
    .update({ status: 'voided', voided_at: voidedAt, voided_by: userId })
    .eq('id', id)
    .eq('status', 'active')
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'expense');
}

export async function updateBed(payload: UpdateBedInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_beds')
    .update({ monthly_rent: payload.monthlyRent, status: payload.status })
    .eq('id', payload.id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'bed details');
}

export async function checkOutTenant(id: string, checkOutDate: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_tenants')
    .update({ status: 'inactive', check_out_date: checkOutDate })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'tenant check-out');
}

export async function checkInTenant(id: string, checkInDate: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_tenants')
    .update({ status: 'active', check_in_date: checkInDate })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'tenant check-in');
}

export async function generateMonthInvoices(propertyId: string, billingMonth: string): Promise<void> {
  const { data, error } = await requireSupabase().rpc('apna_generate_monthly_invoices', {
    property_uuid: propertyId,
    month_key: billingMonth,
  });
  throwQueryError(error);
  if (typeof data !== 'number') {
    throw new Error('Invoice generation did not return the number of invoices created.');
  }
}

export async function recordPayment(payload: NewPaymentInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_payments')
    .insert({
      invoice_id: payload.invoiceId,
      property_id: payload.propertyId,
      amount: payload.amount,
      payment_method: payload.method,
      reference: payload.reference,
      received_at: payload.receivedAt,
      recorded_by: payload.recordedBy,
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'payment');
}

export async function setTenantKyc(
  id: string,
  status: 'verified' | 'rejected',
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_tenants')
    .update({ kyc_status: status })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'tenant KYC status');
}

export async function setOwnerPlan(
  id: string,
  plan: 'free' | 'starter' | 'pro',
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_profiles')
    .update({ plan })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'owner plan');
}

export async function setOwnerSubscriptionStatus(
  id: string,
  status: 'active' | 'past_due',
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_profiles')
    .update({ subscription_status: status })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'owner subscription');
}

export async function setComplaintStatus(
  id: string,
  status: 'open' | 'in_progress' | 'resolved',
): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_complaints')
    .update({ status })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  throwQueryError(error);
  requireWrittenRow(data, 'complaint');
}

export async function createWhatsAppLog(payload: NewWhatsAppLogInput): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('apna_whatsapp_logs')
    .insert({
      property_id: payload.propertyId,
      recipient_phone: payload.recipientPhone,
      template_name: payload.templateName,
      status: 'sent',
    })
    .select('id')
    .single();
  throwQueryError(error);
  requireWrittenRow(data, 'WhatsApp notice log');
}
