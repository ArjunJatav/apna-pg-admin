'use client';

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  adminReducer,
  INITIAL_ADMIN_STATE,
  type AdminAction,
  type NewBedInput,
  type NewBuildingInput,
  type NewExpenseInput,
  type NewFloorInput,
  type NewPropertyInput,
  type NewPaymentInput,
  type NewRoomInput,
  type NewTenantInput,
  type NewWhatsAppLogInput,
  type UpdateBedInput,
  type UpdateBuildingInput,
  type UpdateExpenseInput,
  type UpdateFloorInput,
  type UpdatePropertyInput,
  type UpdateRoomInput,
} from '@/domain/adminReducer';
import { canAccessSection, getDefaultSectionForRole } from '@/domain/permissions';
import {
  selectAdminMetrics,
  selectFilteredDataset,
  selectScopedDataset,
} from '@/domain/selectors';
import {
  createProperty,
  createBed,
  createBuilding,
  createExpense,
  createFloor,
  createRoom,
  createTenant,
  createWhatsAppLog,
  checkInTenant as persistTenantCheckIn,
  checkOutTenant as persistTenantCheckOut,
  fetchAdminDataset,
  generateMonthInvoices,
  recordPayment as persistPayment,
  setComplaintStatus,
  setOwnerPlan,
  setOwnerSubscriptionStatus,
  setPropertyStatus,
  setTenantKyc,
  updateBed,
  updateBuilding,
  updateExpense as persistExpenseUpdate,
  updateFloor,
  updateProperty,
  updateRoom,
  voidExpense as persistExpenseVoid,
} from '@/services/adminService';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { AdminSection, ComplaintStatus, KycStatus, OwnerPlan } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

const OWNER_PLAN_ORDER: readonly OwnerPlan[] = ['free', 'starter', 'pro'];

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** Orchestrates role-scoped console state, search filtering, KPIs, and persistent mutations. */
export function useAdminConsole(user: AdminUser | null) {
  const [state, dispatch] = useReducer(adminReducer, INITIAL_ADMIN_STATE);
  const [section, setSection] = useState<AdminSection>('overview');
  const [search, setSearch] = useState('');
  const [mutationError, setMutationError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      return;
    }

    if (!canAccessSection(user.role, section)) {
      setSection(getDefaultSectionForRole(user.role));
    }
  }, [user, section]);

  const refreshDataset = useCallback(async () => {
    if (!user) {
      return;
    }
    const dataset = await fetchAdminDataset(user);
    dispatch({ type: 'LOAD_SUCCESS', payload: dataset });
  }, [user]);

  const reload = useCallback(async () => {
    if (!user) {
      return;
    }
    dispatch({ type: 'LOAD_START' });
    try {
      await refreshDataset();
    } catch (error) {
      dispatch({
        type: 'LOAD_ERROR',
        payload: getErrorMessage(error, 'Failed to load admin data.'),
      });
    }
  }, [refreshDataset, user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;
    dispatch({ type: 'LOAD_START' });
    void fetchAdminDataset(user)
      .then(dataset => {
        if (active) {
          dispatch({ type: 'LOAD_SUCCESS', payload: dataset });
        }
      })
      .catch(error => {
        if (active) {
          dispatch({
            type: 'LOAD_ERROR',
            payload: getErrorMessage(error, 'Failed to load admin data.'),
          });
        }
      });

    const supabase = getSupabaseClient();
    const tables = [
      'apna_profiles',
      'apna_properties',
      'apna_buildings',
      'apna_floors',
      'apna_rooms',
      'apna_beds',
      'apna_tenants',
      'apna_invoices',
      'apna_payments',
      'apna_expenses',
      'apna_complaints',
      'apna_whatsapp_logs',
    ] as const;

    const channel = supabase?.channel(`apna-admin-data:${user.id}`);
    if (channel) {
      const refreshFromRealtime = () => {
        if (!active) {
          return;
        }
        void refreshDataset().catch(error => {
          if (active) {
            dispatch({
              type: 'LOAD_ERROR',
              payload: getErrorMessage(error, 'Failed to refresh live admin data.'),
            });
          }
        });
      };

      for (const table of tables) {
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          refreshFromRealtime,
        );
      }
      void channel.subscribe();
    }

    return () => {
      active = false;
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user, refreshDataset]);

  const runMutation = useCallback(
    async (
      localAction: AdminAction,
      persist: (activeUser: AdminUser) => Promise<void>,
    ): Promise<boolean> => {
      setMutationError(null);
      if (!user) {
        setMutationError('You must be signed in to make this change.');
        return false;
      }

      if (!getSupabaseClient()) {
        dispatch(localAction);
        return true;
      }

      try {
        await persist(user);
      } catch (error) {
        setMutationError(getErrorMessage(error, 'Could not save this change.'));
        return false;
      }

      try {
        await refreshDataset();
      } catch (error) {
        setMutationError(
          `The change was saved, but the latest data could not be loaded: ${getErrorMessage(
            error,
            'refresh failed',
          )}`,
        );
      }
      return true;
    },
    [refreshDataset, user],
  );

  const scopedDataset = useMemo(
    () => selectScopedDataset(state.dataset, user),
    [state.dataset, user],
  );

  const metrics = useMemo(() => selectAdminMetrics(scopedDataset), [scopedDataset]);

  const filteredDataset = useMemo(
    () => selectFilteredDataset(scopedDataset, search),
    [scopedDataset, search],
  );

  const togglePropertyArchive = useCallback(
    (id: string) => {
      const property = state.dataset?.properties.find(item => item.id === id);
      if (!property) {
        return;
      }
      const status = property.status === 'active' ? 'archived' : 'active';
      return runMutation(
        { type: 'TOGGLE_PROPERTY_ARCHIVE', id },
        () => setPropertyStatus(id, status),
      );
    },
    [runMutation, state.dataset],
  );

  const addProperty = useCallback(
    (payload: NewPropertyInput) =>
      runMutation(
        { type: 'ADD_PROPERTY', payload },
        activeUser => createProperty(activeUser, payload),
      ),
    [runMutation],
  );

  const editProperty = useCallback(
    (id: string, payload: UpdatePropertyInput) =>
      runMutation(
        { type: 'UPDATE_PROPERTY', id, payload },
        () => updateProperty(id, payload),
      ),
    [runMutation],
  );

  const addBuilding = useCallback(
    (payload: NewBuildingInput) =>
      runMutation(
        { type: 'ADD_BUILDING', payload },
        () => createBuilding(payload),
      ),
    [runMutation],
  );

  const editBuilding = useCallback(
    (payload: UpdateBuildingInput) =>
      runMutation(
        { type: 'UPDATE_BUILDING', payload },
        () => updateBuilding(payload),
      ),
    [runMutation],
  );

  const addFloor = useCallback(
    (payload: NewFloorInput) =>
      runMutation({ type: 'ADD_FLOOR', payload }, () => createFloor(payload)),
    [runMutation],
  );

  const editFloor = useCallback(
    (payload: UpdateFloorInput) =>
      runMutation({ type: 'UPDATE_FLOOR', payload }, () => updateFloor(payload)),
    [runMutation],
  );

  const addRoom = useCallback(
    (payload: NewRoomInput) =>
      runMutation({ type: 'ADD_ROOM', payload }, () => createRoom(payload)),
    [runMutation],
  );

  const editRoom = useCallback(
    (payload: UpdateRoomInput) =>
      runMutation({ type: 'UPDATE_ROOM', payload }, () => updateRoom(payload)),
    [runMutation],
  );

  const addBed = useCallback(
    (payload: NewBedInput) =>
      runMutation({ type: 'ADD_BED', payload }, () => createBed(payload)),
    [runMutation],
  );

  const editBed = useCallback(
    (payload: UpdateBedInput) =>
      runMutation({ type: 'UPDATE_BED', payload }, () => updateBed(payload)),
    [runMutation],
  );

  const addExpense = useCallback(
    (payload: NewExpenseInput) =>
      runMutation({ type: 'ADD_EXPENSE', payload }, () => createExpense(payload)),
    [runMutation],
  );

  const editExpense = useCallback(
    (payload: UpdateExpenseInput) =>
      runMutation(
        { type: 'UPDATE_EXPENSE', payload },
        () => persistExpenseUpdate(payload),
      ),
    [runMutation],
  );

  const voidExpense = useCallback(
    (id: string) => {
      const voidedAt = new Date().toISOString();
      const localPayload = {
        id,
        voidedAt,
        voidedBy: user?.fullName ?? 'Owner',
      };
      return runMutation(
        { type: 'VOID_EXPENSE', payload: localPayload },
        activeUser => persistExpenseVoid(id, activeUser.id, voidedAt),
      );
    },
    [runMutation, user],
  );

  const setTenantKycStatus = useCallback(
    (id: string, status: Extract<KycStatus, 'verified' | 'rejected'>) =>
      runMutation(
        { type: 'SET_TENANT_KYC', id, status },
        () => setTenantKyc(id, status),
      ),
    [runMutation],
  );

  const addTenant = useCallback(
    (payload: NewTenantInput) =>
      runMutation(
        { type: 'ADD_TENANT', payload },
        () => createTenant(payload),
      ),
    [runMutation],
  );

  const checkOutTenant = useCallback(
    (id: string, checkOutDate: string) =>
      runMutation(
        { type: 'CHECK_OUT_TENANT', id, checkOutDate },
        () => persistTenantCheckOut(id, checkOutDate),
      ),
    [runMutation],
  );

  const checkInTenant = useCallback(
    (id: string, checkInDate: string) =>
      runMutation(
        { type: 'CHECK_IN_TENANT', id, checkInDate },
        () => persistTenantCheckIn(id, checkInDate),
      ),
    [runMutation],
  );

  const cycleOwnerPlan = useCallback(
    (id: string) => {
      const owner = state.dataset?.owners.find(item => item.id === id);
      if (!owner) {
        return;
      }
      const nextPlan =
        OWNER_PLAN_ORDER[(OWNER_PLAN_ORDER.indexOf(owner.plan) + 1) % OWNER_PLAN_ORDER.length] ??
        'free';
      return runMutation(
        { type: 'CYCLE_OWNER_PLAN', id },
        () => setOwnerPlan(id, nextPlan),
      );
    },
    [runMutation, state.dataset],
  );

  const toggleOwnerBilling = useCallback(
    (id: string) => {
      const owner = state.dataset?.owners.find(item => item.id === id);
      if (!owner) {
        return;
      }
      const status = owner.subscriptionStatus === 'active' ? 'past_due' : 'active';
      return runMutation(
        { type: 'TOGGLE_OWNER_BILLING', id },
        () => setOwnerSubscriptionStatus(id, status),
      );
    },
    [runMutation, state.dataset],
  );

  const generateInvoices = useCallback(
    (propertyId: string, billingMonth: string) =>
      runMutation(
        { type: 'GENERATE_MONTH_INVOICES', propertyId, billingMonth },
        () => generateMonthInvoices(propertyId, billingMonth),
      ),
    [runMutation],
  );

  const recordPayment = useCallback(
    (payload: NewPaymentInput) => {
      const localPayload = { ...payload, recordedBy: user?.fullName ?? payload.recordedBy };
      return runMutation(
        { type: 'RECORD_PAYMENT', payload: localPayload },
        activeUser => persistPayment({ ...localPayload, recordedBy: activeUser.id }),
      );
    },
    [runMutation, user],
  );

  const updateComplaintStatus = useCallback(
    (id: string, status: ComplaintStatus) =>
      runMutation(
        { type: 'UPDATE_COMPLAINT_STATUS', id, status },
        () => setComplaintStatus(id, status),
      ),
    [runMutation],
  );

  const sendWhatsAppNotice = useCallback(
    (payload: NewWhatsAppLogInput) =>
      runMutation(
        { type: 'SEND_WHATSAPP_LOG', payload },
        () => createWhatsAppLog(payload),
      ),
    [runMutation],
  );

  return {
    section,
    setSection,
    search,
    setSearch,
    dataset: scopedDataset,
    filteredDataset,
    isLoading: state.isLoading,
    error: state.error,
    mutationError,
    reload,
    metrics,
    actions: {
      togglePropertyArchive,
      addProperty,
      editProperty,
      addBuilding,
      editBuilding,
      addFloor,
      editFloor,
      addRoom,
      editRoom,
      addBed,
      editBed,
      addExpense,
      editExpense,
      voidExpense,
      setTenantKyc: setTenantKycStatus,
      addTenant,
      checkInTenant,
      checkOutTenant,
      cycleOwnerPlan,
      toggleOwnerBilling,
      generateInvoices,
      recordPayment,
      updateComplaintStatus,
      sendWhatsAppNotice,
    },
  };
}
