'use client';

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  adminReducer,
  INITIAL_ADMIN_STATE,
  type NewPropertyInput,
  type NewTenantInput,
  type NewWhatsAppLogInput,
} from '@/domain/adminReducer';
import { canAccessSection, getDefaultSectionForRole } from '@/domain/permissions';
import {
  selectAdminMetrics,
  selectFilteredDataset,
  selectScopedDataset,
} from '@/domain/selectors';
import { fetchAdminDataset } from '@/services/adminService';
import type { AdminSection, ComplaintStatus, KycStatus } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

/** Orchestrates role-scoped console state, search filtering, KPIs, and mutations. */
export function useAdminConsole(user: AdminUser | null) {
  const [state, dispatch] = useReducer(adminReducer, INITIAL_ADMIN_STATE);
  const [section, setSection] = useState<AdminSection>('overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user) {
      return;
    }

    if (!canAccessSection(user.role, section)) {
      setSection(getDefaultSectionForRole(user.role));
    }
  }, [user, section]);

  useEffect(() => {
    if (!user) {
      return;
    }

    let cancelled = false;

    async function load() {
      dispatch({ type: 'LOAD_START' });
      try {
        const data = await fetchAdminDataset(user);
        if (!cancelled) {
          dispatch({ type: 'LOAD_SUCCESS', payload: data });
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load admin dataset.';
          dispatch({ type: 'LOAD_ERROR', payload: message });
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const scopedDataset = useMemo(
    () => selectScopedDataset(state.dataset, user),
    [state.dataset, user],
  );

  const metrics = useMemo(() => selectAdminMetrics(scopedDataset), [scopedDataset]);

  const filteredDataset = useMemo(
    () => selectFilteredDataset(scopedDataset, search),
    [scopedDataset, search],
  );

  const togglePropertyArchive = useCallback((id: string) => {
    dispatch({ type: 'TOGGLE_PROPERTY_ARCHIVE', id });
  }, []);

  const addProperty = useCallback((payload: NewPropertyInput) => {
    dispatch({ type: 'ADD_PROPERTY', payload });
  }, []);

  const setTenantKyc = useCallback(
    (id: string, status: Extract<KycStatus, 'verified' | 'rejected'>) => {
      dispatch({ type: 'SET_TENANT_KYC', id, status });
    },
    [],
  );

  const addTenant = useCallback((payload: NewTenantInput) => {
    dispatch({ type: 'ADD_TENANT', payload });
  }, []);

  const cycleOwnerPlan = useCallback((id: string) => {
    dispatch({ type: 'CYCLE_OWNER_PLAN', id });
  }, []);

  const toggleOwnerBilling = useCallback((id: string) => {
    dispatch({ type: 'TOGGLE_OWNER_BILLING', id });
  }, []);

  const markInvoicePaid = useCallback((id: string) => {
    dispatch({ type: 'MARK_INVOICE_PAID', id });
  }, []);

  const updateComplaintStatus = useCallback((id: string, status: ComplaintStatus) => {
    dispatch({ type: 'UPDATE_COMPLAINT_STATUS', id, status });
  }, []);

  const sendWhatsAppNotice = useCallback((payload: NewWhatsAppLogInput) => {
    dispatch({ type: 'SEND_WHATSAPP_LOG', payload });
  }, []);

  return {
    section,
    setSection,
    search,
    setSearch,
    dataset: scopedDataset,
    filteredDataset,
    isLoading: state.isLoading,
    error: state.error,
    metrics,
    actions: {
      togglePropertyArchive,
      addProperty,
      setTenantKyc,
      addTenant,
      cycleOwnerPlan,
      toggleOwnerBilling,
      markInvoicePaid,
      updateComplaintStatus,
      sendWhatsAppNotice,
    },
  };
}
