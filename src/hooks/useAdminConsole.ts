'use client';

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { adminReducer, INITIAL_ADMIN_STATE } from '@/domain/adminReducer';
import { selectAdminMetrics, selectFilteredDataset } from '@/domain/selectors';
import { fetchAdminDataset } from '@/services/adminService';
import type { AdminSection, KycStatus } from '@/types/admin';

/** Orchestrates Super Admin console state, search filtering, KPIs, and mutations. */
export function useAdminConsole() {
  const [state, dispatch] = useReducer(adminReducer, INITIAL_ADMIN_STATE);
  const [section, setSection] = useState<AdminSection>('overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      dispatch({ type: 'LOAD_START' });
      try {
        const data = await fetchAdminDataset();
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
  }, []);

  const metrics = useMemo(() => selectAdminMetrics(state.dataset), [state.dataset]);

  const filteredDataset = useMemo(
    () => selectFilteredDataset(state.dataset, search),
    [state.dataset, search],
  );

  const togglePropertyArchive = useCallback((id: string) => {
    dispatch({ type: 'TOGGLE_PROPERTY_ARCHIVE', id });
  }, []);

  const setTenantKyc = useCallback(
    (id: string, status: Extract<KycStatus, 'verified' | 'rejected'>) => {
      dispatch({ type: 'SET_TENANT_KYC', id, status });
    },
    [],
  );

  const cycleOwnerPlan = useCallback((id: string) => {
    dispatch({ type: 'CYCLE_OWNER_PLAN', id });
  }, []);

  const resolveComplaint = useCallback((id: string) => {
    dispatch({ type: 'RESOLVE_COMPLAINT', id });
  }, []);

  return {
    section,
    setSection,
    search,
    setSearch,
    dataset: state.dataset,
    filteredDataset,
    isLoading: state.isLoading,
    error: state.error,
    metrics,
    actions: {
      togglePropertyArchive,
      setTenantKyc,
      cycleOwnerPlan,
      resolveComplaint,
    },
  };
}
