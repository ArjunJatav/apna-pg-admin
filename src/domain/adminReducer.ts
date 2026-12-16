import type {
  AdminDataset,
  AdminProperty,
  AdminTenant,
  ComplaintStatus,
  KycStatus,
  OwnerPlan,
} from '@/types/admin';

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
  totalBeds: number;
  occupiedBeds: number;
  monthlyRevenue: number;
}

export interface NewTenantInput {
  name: string;
  phone: string;
  propertyName: string;
  roomBed: string;
  monthlyRent: number;
  idMasked: string;
}

export interface NewWhatsAppLogInput {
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
  | { type: 'SET_TENANT_KYC'; id: string; status: Extract<KycStatus, 'verified' | 'rejected'> }
  | { type: 'ADD_TENANT'; payload: NewTenantInput }
  | { type: 'CYCLE_OWNER_PLAN'; id: string }
  | { type: 'TOGGLE_OWNER_BILLING'; id: string }
  | { type: 'MARK_INVOICE_PAID'; id: string }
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
        status: 'active',
      };
      return updateDataset(state, dataset => ({
        ...dataset,
        properties: [created, ...dataset.properties],
      }));
    }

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
        properties: dataset.properties.map(property => {
          if (property.name !== created.propertyName) {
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

    case 'MARK_INVOICE_PAID':
      return updateDataset(state, dataset => ({
        ...dataset,
        invoices: dataset.invoices.map(invoice => {
          if (invoice.id !== action.id) {
            return invoice;
          }
          const totalAmount = invoice.rent + invoice.electricity + invoice.mess;
          return {
            ...invoice,
            paidAmount: totalAmount,
            balanceDue: 0,
            status: 'paid',
          };
        }),
      }));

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
