import type {
  AdminDataset,
  AdminBed,
  AdminBuilding,
  AdminExpense,
  AdminFloor,
  AdminProperty,
  AdminRoom,
  AdminTenant,
  BedStatus,
  ComplaintStatus,
  KycStatus,
  PaymentMethod,
  OwnerPlan,
  TenantStatus,
} from '@/types/admin';
import { ROOM_BED_CAPACITY } from '@/domain/inventory';

const OWNER_PLAN_ORDER: readonly OwnerPlan[] = ['free', 'starter', 'pro'];

export interface AdminState {
  dataset: AdminDataset | null;
  isLoading: boolean;
  error: string | null;
}

export interface NewPropertyInput {
  name: string;
  ownerName: string;
  city: string;
  address: string;
  description: string;
  pgType: 'boys' | 'girls' | 'co_living';
  rules: string;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  latitude: number | null;
  longitude: number | null;
}

export type UpdatePropertyInput = Pick<
  AdminProperty,
  | 'name'
  | 'city'
  | 'address'
  | 'description'
  | 'pgType'
  | 'rules'
  | 'checkInTime'
  | 'checkOutTime'
  | 'amenities'
  | 'latitude'
  | 'longitude'
>;

export interface NewBuildingInput {
  propertyId: string;
  name: string;
  notes: string;
}

export interface UpdateBuildingInput {
  id: string;
  name: string;
  notes: string;
}

export interface NewFloorInput {
  buildingId: string;
  floorNumber: number;
  name: string;
}

export interface UpdateFloorInput {
  id: string;
  floorNumber: number;
  name: string;
}

export interface NewRoomInput {
  floorId: string;
  roomNumber: string;
  roomType: 'single' | 'double' | 'triple' | 'four';
  bathroomType: 'attached' | 'common';
  hasAc: boolean;
  monthlyRent: number;
  amenities: string[];
}

export interface UpdateRoomInput extends Omit<NewRoomInput, 'floorId'> {
  id: string;
}

export interface NewBedInput {
  roomId: string;
  bedNumber: string;
  monthlyRent: number;
}

export interface UpdateBedInput {
  id: string;
  monthlyRent: number;
  status: Extract<BedStatus, 'available' | 'maintenance'>;
}

export interface NewExpenseInput {
  propertyId: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
}

export interface UpdateExpenseInput extends NewExpenseInput {
  id: string;
}

export interface VoidExpenseInput {
  id: string;
  voidedAt: string;
  voidedBy: string;
}

export interface NewTenantInput {
  propertyId: string;
  bedId: string;
  name: string;
  phone: string;
  propertyName: string;
  roomBed: string;
  monthlyRent: number;
  status: TenantStatus;
  checkInDate: string;
  checkOutDate: string | null;
  idMasked: string;
}

export interface NewPaymentInput {
  invoiceId: string;
  propertyId: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  receivedAt: string;
  recordedBy: string;
}

export interface NewWhatsAppLogInput {
  propertyId: string;
  recipientPhone: string;
  templateName: string;
  propertyName: string;
}

export type AdminAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: AdminDataset }
  | { type: 'LOAD_ERROR'; payload: string }
  | { type: 'TOGGLE_PROPERTY_ARCHIVE'; id: string }
  | { type: 'ADD_PROPERTY'; payload: NewPropertyInput }
  | { type: 'UPDATE_PROPERTY'; id: string; payload: UpdatePropertyInput }
  | { type: 'ADD_BUILDING'; payload: NewBuildingInput }
  | { type: 'UPDATE_BUILDING'; payload: UpdateBuildingInput }
  | { type: 'ADD_FLOOR'; payload: NewFloorInput }
  | { type: 'UPDATE_FLOOR'; payload: UpdateFloorInput }
  | { type: 'ADD_ROOM'; payload: NewRoomInput }
  | { type: 'UPDATE_ROOM'; payload: UpdateRoomInput }
  | { type: 'ADD_BED'; payload: NewBedInput }
  | { type: 'UPDATE_BED'; payload: UpdateBedInput }
  | { type: 'ADD_EXPENSE'; payload: NewExpenseInput }
  | { type: 'UPDATE_EXPENSE'; payload: UpdateExpenseInput }
  | { type: 'VOID_EXPENSE'; payload: VoidExpenseInput }
  | { type: 'SET_TENANT_KYC'; id: string; status: Extract<KycStatus, 'verified' | 'rejected'> }
  | { type: 'ADD_TENANT'; payload: NewTenantInput }
  | { type: 'CHECK_IN_TENANT'; id: string; checkInDate: string }
  | { type: 'CHECK_OUT_TENANT'; id: string; checkOutDate: string }
  | { type: 'CYCLE_OWNER_PLAN'; id: string }
  | { type: 'TOGGLE_OWNER_BILLING'; id: string }
  | { type: 'GENERATE_MONTH_INVOICES'; propertyId: string; billingMonth: string }
  | { type: 'RECORD_PAYMENT'; payload: NewPaymentInput }
  | { type: 'UPDATE_COMPLAINT_STATUS'; id: string; status: ComplaintStatus }
  | { type: 'SEND_WHATSAPP_LOG'; payload: NewWhatsAppLogInput };

export const INITIAL_ADMIN_STATE: AdminState = {
  dataset: null,
  isLoading: true,
  error: null,
};

function getNextPlan(current: OwnerPlan): OwnerPlan {
  const index = OWNER_PLAN_ORDER.indexOf(current);
  return OWNER_PLAN_ORDER[(index + 1) % OWNER_PLAN_ORDER.length] ?? 'free';
}

function formatLogTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function updateDataset(
  state: AdminState,
  updater: (dataset: AdminDataset) => AdminDataset,
): AdminState {
  if (!state.dataset) {
    return state;
  }
  return {
    ...state,
    dataset: updater(state.dataset),
  };
}

/** Pure state reducer for loading and mutating the admin dataset. */
export function adminReducer(state: AdminState, action: AdminAction): AdminState {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, isLoading: true, error: null };

    case 'LOAD_SUCCESS':
      return { dataset: action.payload, isLoading: false, error: null };

    case 'LOAD_ERROR':
      return { ...state, isLoading: false, error: action.payload };

    case 'TOGGLE_PROPERTY_ARCHIVE':
      return updateDataset(state, dataset => ({
        ...dataset,
        properties: dataset.properties.map(property =>
          property.id === action.id
            ? { ...property, status: property.status === 'active' ? 'archived' : 'active' }
            : property,
        ),
      }));

    case 'ADD_PROPERTY': {
      const created: AdminProperty = {
        ...action.payload,
        id: `prop-${Date.now()}`,
        totalBeds: 0,
        occupiedBeds: 0,
        monthlyRevenue: 0,
        status: 'active',
      };
      return updateDataset(state, dataset => ({
        ...dataset,
        properties: [created, ...dataset.properties],
      }));
    }

    case 'UPDATE_PROPERTY':
      return updateDataset(state, dataset => ({
        ...dataset,
        properties: dataset.properties.map(property =>
          property.id === action.id ? { ...property, ...action.payload } : property,
        ),
      }));

    case 'ADD_BUILDING': {
      const created: AdminBuilding = { ...action.payload, id: `bld-${Date.now()}` };
      return updateDataset(state, dataset => ({
        ...dataset,
        buildings: [created, ...dataset.buildings],
      }));
    }

    case 'UPDATE_BUILDING':
      return updateDataset(state, dataset => ({
        ...dataset,
        buildings: dataset.buildings.map(building =>
          building.id === action.payload.id
            ? { ...building, name: action.payload.name, notes: action.payload.notes }
            : building,
        ),
      }));

    case 'ADD_FLOOR': {
      const created: AdminFloor = { ...action.payload, id: `floor-${Date.now()}` };
      return updateDataset(state, dataset => ({
        ...dataset,
        floors: [created, ...dataset.floors],
      }));
    }

    case 'UPDATE_FLOOR':
      return updateDataset(state, dataset => ({
        ...dataset,
        floors: dataset.floors.map(floor =>
          floor.id === action.payload.id
            ? {
                ...floor,
                floorNumber: action.payload.floorNumber,
                name: action.payload.name,
              }
            : floor,
        ),
      }));

    case 'ADD_ROOM': {
      const created: AdminRoom = {
        ...action.payload,
        id: `room-${Date.now()}`,
        maintenanceStatus: 'ready',
      };
      const beds: AdminBed[] = Array.from(
        { length: ROOM_BED_CAPACITY[created.roomType] },
        (_, index) => ({
          id: `bed-${created.id}-${index + 1}`,
          roomId: created.id,
          bedNumber: String(index + 1),
          monthlyRent: created.monthlyRent,
          status: 'available',
        }),
      );
      return updateDataset(state, dataset => {
        const floor = dataset.floors.find(item => item.id === created.floorId);
        const building = floor
          ? dataset.buildings.find(item => item.id === floor.buildingId)
          : undefined;
        return {
          ...dataset,
          rooms: [created, ...dataset.rooms],
          beds: [...beds, ...dataset.beds],
          properties: dataset.properties.map(property =>
            property.id === building?.propertyId
              ? { ...property, totalBeds: property.totalBeds + beds.length }
              : property,
          ),
        };
      });
    }

    case 'UPDATE_ROOM':
      return updateDataset(state, dataset => ({
        ...dataset,
        rooms: dataset.rooms.map(room =>
          room.id === action.payload.id ? { ...room, ...action.payload } : room,
        ),
      }));

    case 'ADD_BED': {
      const created: AdminBed = {
        ...action.payload,
        id: `bed-${Date.now()}`,
        status: 'available',
      };
      return updateDataset(state, dataset => {
        const room = dataset.rooms.find(item => item.id === created.roomId);
        const floor = room && dataset.floors.find(item => item.id === room.floorId);
        const building = floor
          ? dataset.buildings.find(item => item.id === floor.buildingId)
          : undefined;
        return {
          ...dataset,
          beds: [created, ...dataset.beds],
          properties: dataset.properties.map(property =>
            property.id === building?.propertyId
              ? { ...property, totalBeds: property.totalBeds + 1 }
              : property,
          ),
        };
      });
    }

    case 'UPDATE_BED':
      return updateDataset(state, dataset => ({
        ...dataset,
        beds: dataset.beds.map(bed =>
          bed.id === action.payload.id
            ? { ...bed, monthlyRent: action.payload.monthlyRent, status: action.payload.status }
            : bed,
        ),
      }));

    case 'ADD_EXPENSE': {
      const created: AdminExpense = {
        ...action.payload,
        id: `expense-${Date.now()}`,
        status: 'active',
        voidedAt: null,
        voidedBy: null,
      };
      return updateDataset(state, dataset => {
        const property = dataset.properties.find(item => item.id === created.propertyId);
        return {
          ...dataset,
          expenses: [created, ...dataset.expenses],
          activities: [
            {
              id: `activity-expense-${created.id}`,
              propertyId: created.propertyId,
              title: 'Expense recorded',
              details: `${property?.name ?? 'Property'} · ${created.category} · ${created.amount}`,
              occurredAt: formatLogTimestamp(new Date()),
            },
            ...dataset.activities,
          ],
        };
      });
    }

    case 'UPDATE_EXPENSE':
      return updateDataset(state, dataset => ({
        ...dataset,
        expenses: dataset.expenses.map(expense =>
          expense.id === action.payload.id && expense.status === 'active'
            ? {
                ...expense,
                propertyId: action.payload.propertyId,
                category: action.payload.category,
                description: action.payload.description,
                amount: action.payload.amount,
                expenseDate: action.payload.expenseDate,
              }
            : expense,
        ),
      }));

    case 'VOID_EXPENSE':
      return updateDataset(state, dataset => {
        const expense = dataset.expenses.find(item => item.id === action.payload.id);
        if (!expense || expense.status === 'voided') {
          return dataset;
        }
        return {
          ...dataset,
          expenses: dataset.expenses.map(item =>
            item.id === expense.id
              ? {
                  ...item,
                  status: 'voided',
                  voidedAt: action.payload.voidedAt,
                  voidedBy: action.payload.voidedBy,
                }
              : item,
          ),
          activities: [
            {
              id: `activity-void-expense-${expense.id}`,
              propertyId: expense.propertyId,
              title: 'Expense voided',
              details: `${expense.category} · ${expense.amount}`,
              occurredAt: action.payload.voidedAt,
            },
            ...dataset.activities,
          ],
        };
      });

    case 'SET_TENANT_KYC':
      return updateDataset(state, dataset => ({
        ...dataset,
        tenants: dataset.tenants.map(tenant =>
          tenant.id === action.id ? { ...tenant, kycStatus: action.status } : tenant,
        ),
      }));

    case 'ADD_TENANT': {
      const created: AdminTenant = {
        ...action.payload,
        id: `ten-${Date.now()}`,
        kycStatus: 'pending',
      };
      return updateDataset(state, dataset => ({
        ...dataset,
        tenants: [created, ...dataset.tenants],
        beds: dataset.beds.map(bed =>
          bed.id === created.bedId
            ? { ...bed, status: created.status === 'active' ? 'occupied' : 'reserved' }
            : bed,
        ),
        properties: dataset.properties.map(property => {
          if (property.id !== created.propertyId || created.status !== 'active') {
            return property;
          }
          return {
            ...property,
            occupiedBeds: Math.min(property.totalBeds, property.occupiedBeds + 1),
            monthlyRevenue: property.monthlyRevenue + created.monthlyRent,
          };
        }),
      }));
    }

    case 'CHECK_OUT_TENANT':
      return updateDataset(state, dataset => {
        const tenant = dataset.tenants.find(item => item.id === action.id);
        if (!tenant || tenant.status !== 'active') {
          return dataset;
        }
        return {
          ...dataset,
          tenants: dataset.tenants.map(item =>
            item.id === action.id
              ? { ...item, status: 'inactive', checkOutDate: action.checkOutDate }
              : item,
          ),
          beds: dataset.beds.map(bed =>
            bed.id === tenant.bedId ? { ...bed, status: 'available' } : bed,
          ),
          properties: dataset.properties.map(property =>
            property.id === tenant.propertyId
              ? {
                  ...property,
                  occupiedBeds: Math.max(0, property.occupiedBeds - 1),
                  monthlyRevenue: Math.max(0, property.monthlyRevenue - tenant.monthlyRent),
                }
              : property,
          ),
        };
      });

    case 'CHECK_IN_TENANT':
      return updateDataset(state, dataset => {
        const tenant = dataset.tenants.find(item => item.id === action.id);
        if (!tenant || tenant.status !== 'upcoming') {
          return dataset;
        }
        return {
          ...dataset,
          tenants: dataset.tenants.map(item =>
            item.id === action.id
              ? { ...item, status: 'active', checkInDate: action.checkInDate }
              : item,
          ),
          beds: dataset.beds.map(bed =>
            bed.id === tenant.bedId ? { ...bed, status: 'occupied' } : bed,
          ),
          properties: dataset.properties.map(property =>
            property.id === tenant.propertyId
              ? {
                  ...property,
                  occupiedBeds: Math.min(property.totalBeds, property.occupiedBeds + 1),
                  monthlyRevenue: property.monthlyRevenue + tenant.monthlyRent,
                }
              : property,
          ),
        };
      });

    case 'CYCLE_OWNER_PLAN':
      return updateDataset(state, dataset => ({
        ...dataset,
        owners: dataset.owners.map(owner =>
          owner.id === action.id ? { ...owner, plan: getNextPlan(owner.plan) } : owner,
        ),
      }));

    case 'TOGGLE_OWNER_BILLING':
      return updateDataset(state, dataset => ({
        ...dataset,
        owners: dataset.owners.map(owner =>
          owner.id === action.id
            ? {
                ...owner,
                subscriptionStatus:
                  owner.subscriptionStatus === 'active' ? 'past_due' : 'active',
              }
            : owner,
        ),
      }));

    case 'GENERATE_MONTH_INVOICES':
      return updateDataset(state, dataset => {
        const property = dataset.properties.find(item => item.id === action.propertyId);
        if (!property) {
          return dataset;
        }
        const existingTenantIds = new Set(
          dataset.invoices
            .filter(invoice => invoice.billingMonth === action.billingMonth)
            .map(invoice => invoice.tenantId),
        );
        const newInvoices = dataset.tenants
          .filter(
            tenant =>
              tenant.propertyId === action.propertyId &&
              tenant.status === 'active' &&
              !existingTenantIds.has(tenant.id),
          )
          .map(tenant => ({
            id: `inv-${Date.now()}-${tenant.id}`,
            propertyId: property.id,
            tenantId: tenant.id,
            tenantName: tenant.name,
            propertyName: property.name,
            billingMonth: action.billingMonth,
            rent: tenant.monthlyRent,
            electricity: 0,
            mess: 0,
            paidAmount: 0,
            balanceDue: tenant.monthlyRent,
            status: 'due' as const,
          }));
        return { ...dataset, invoices: [...newInvoices, ...dataset.invoices] };
      });

    case 'RECORD_PAYMENT':
      return updateDataset(state, dataset => {
        const invoice = dataset.invoices.find(item => item.id === action.payload.invoiceId);
        if (!invoice || action.payload.amount <= 0 || action.payload.amount > invoice.balanceDue) {
          return dataset;
        }
        const paidAmount = invoice.paidAmount + action.payload.amount;
        const balanceDue = Math.max(0, invoice.balanceDue - action.payload.amount);
        const payment = { ...action.payload, id: `payment-${Date.now()}` };
        return {
          ...dataset,
          payments: [payment, ...dataset.payments],
          activities: [
            {
              id: `activity-payment-${Date.now()}`,
              propertyId: payment.propertyId,
              title: 'Rent payment received',
              details: `${payment.recordedBy} · ${payment.method} · ${payment.amount}`,
              occurredAt: payment.receivedAt,
            },
            ...dataset.activities,
          ],
          invoices: dataset.invoices.map(item =>
            item.id === invoice.id
              ? {
                  ...item,
                  paidAmount,
                  balanceDue,
                  status: balanceDue === 0 ? 'paid' : 'partial',
                }
              : item,
          ),
        };
      });

    case 'UPDATE_COMPLAINT_STATUS':
      return updateDataset(state, dataset => ({
        ...dataset,
        complaints: dataset.complaints.map(complaint =>
          complaint.id === action.id ? { ...complaint, status: action.status } : complaint,
        ),
      }));

    case 'SEND_WHATSAPP_LOG':
      return updateDataset(state, dataset => ({
        ...dataset,
        whatsAppLogs: [
          {
            id: `wa-${Date.now()}`,
            propertyId: action.payload.propertyId,
            recipientPhone: action.payload.recipientPhone,
            templateName: action.payload.templateName,
            propertyName: action.payload.propertyName,
            status: 'sent',
            createdAt: formatLogTimestamp(new Date()),
          },
          ...dataset.whatsAppLogs,
        ],
      }));

    default:
      return state;
  }
}
