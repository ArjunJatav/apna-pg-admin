import type { AdminDataset, KycStatus, OwnerPlan } from '@/types/admin';

const OWNER_PLAN_ORDER: readonly OwnerPlan[] = ['free', 'starter', 'pro'];

export interface AdminState {
  dataset: AdminDataset | null;
  isLoading: boolean;
  error: string | null;
}

export type AdminAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: AdminDataset }
  | { type: 'LOAD_ERROR'; payload: string }
  | { type: 'TOGGLE_PROPERTY_ARCHIVE'; id: string }
  | { type: 'SET_TENANT_KYC'; id: string; status: Extract<KycStatus, 'verified' | 'rejected'> }
  | { type: 'CYCLE_OWNER_PLAN'; id: string }
  | { type: 'RESOLVE_COMPLAINT'; id: string };

export const INITIAL_ADMIN_STATE: AdminState = {
  dataset: null,
  isLoading: true,
  error: null,
};

function getNextPlan(current: OwnerPlan): OwnerPlan {
  const index = OWNER_PLAN_ORDER.indexOf(current);
  return OWNER_PLAN_ORDER[(index + 1) % OWNER_PLAN_ORDER.length] ?? 'free';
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

/** Pure state reducer for loading and mutating the Super Admin dataset. */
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

    case 'SET_TENANT_KYC':
      return updateDataset(state, dataset => ({
        ...dataset,
        tenants: dataset.tenants.map(tenant =>
          tenant.id === action.id ? { ...tenant, kycStatus: action.status } : tenant,
        ),
      }));

    case 'CYCLE_OWNER_PLAN':
      return updateDataset(state, dataset => ({
        ...dataset,
        owners: dataset.owners.map(owner =>
          owner.id === action.id ? { ...owner, plan: getNextPlan(owner.plan) } : owner,
        ),
      }));

    case 'RESOLVE_COMPLAINT':
      return updateDataset(state, dataset => ({
        ...dataset,
        complaints: dataset.complaints.map(complaint =>
          complaint.id === action.id ? { ...complaint, status: 'resolved' } : complaint,
        ),
      }));

    default:
      return state;
  }
}
