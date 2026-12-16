'use client';

import React, { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { AppShell } from '@/components/layout/AppShell';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { BillingSection } from '@/components/sections/BillingSection';
import { ComplaintsSection } from '@/components/sections/ComplaintsSection';
import { OverviewSection } from '@/components/sections/OverviewSection';
import { OwnersSection } from '@/components/sections/OwnersSection';
import { PropertiesSection } from '@/components/sections/PropertiesSection';
import { TenantsSection } from '@/components/sections/TenantsSection';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAuth } from '@/context/AuthContext';
import { canAccessSection, getRoleCapabilities } from '@/domain/permissions';
import { useAdminConsole } from '@/hooks/useAdminConsole';
import { useTheme } from '@/hooks/useTheme';

/** Top-level role-aware Admin Console protected by session authentication. */
export function AdminConsole(): React.JSX.Element | null {
  const router = useRouter();
  const { session, isChecking, isAuthenticated, signOut } = useAuth();
  const { themeMode, toggleTheme } = useTheme();
  const activeUser = session?.user ?? null;

  const {
    section,
    setSection,
    search,
    setSearch,
    dataset,
    filteredDataset,
    isLoading,
    error,
    metrics,
    actions,
  } = useAdminConsole(activeUser);

  useEffect(() => {
    if (!isChecking && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isChecking, isAuthenticated, router]);

  const handleSignOut = useCallback(async () => {
    await signOut();
    router.replace('/login');
  }, [signOut, router]);

  if (isChecking || !isAuthenticated || !activeUser) {
    return (
      <AmbientBackdrop>
        <GlassCard className="auth-loading-card">Verifying admin session...</GlassCard>
      </AmbientBackdrop>
    );
  }

  const capabilities = getRoleCapabilities(activeUser.role);

  function renderActiveSection(): React.JSX.Element | null {
    if (isLoading) {
      return <GlassCard className="glass-table-wrap">Loading workspace...</GlassCard>;
    }

    if (error) {
      return <GlassCard className="glass-table-wrap">{error}</GlassCard>;
    }

    if (!filteredDataset || !activeUser || !dataset) {
      return null;
    }

    const activeSection = canAccessSection(activeUser.role, section) ? section : 'overview';

    switch (activeSection) {
      case 'overview':
        return (
          <OverviewSection
            metrics={metrics}
            properties={filteredDataset.properties}
            role={activeUser.role}
          />
        );
      case 'properties':
        return (
          <PropertiesSection
            properties={filteredDataset.properties}
            ownerName={activeUser.fullName}
            capabilities={capabilities}
            onToggleArchive={actions.togglePropertyArchive}
            onAddProperty={actions.addProperty}
          />
        );
      case 'owners':
        return (
          <OwnersSection
            owners={filteredDataset.owners}
            onCyclePlan={actions.cycleOwnerPlan}
            onToggleBilling={actions.toggleOwnerBilling}
          />
        );
      case 'tenants':
        return (
          <TenantsSection
            tenants={filteredDataset.tenants}
            properties={dataset.properties}
            capabilities={capabilities}
            onUpdateKyc={actions.setTenantKyc}
            onAddTenant={actions.addTenant}
          />
        );
      case 'billing':
        return (
          <BillingSection
            invoices={filteredDataset.invoices}
            capabilities={capabilities}
            onMarkPaid={actions.markInvoicePaid}
          />
        );
      case 'complaints':
        return (
          <ComplaintsSection
            complaints={filteredDataset.complaints}
            whatsAppLogs={filteredDataset.whatsAppLogs}
            properties={dataset.properties}
            capabilities={capabilities}
            onUpdateComplaintStatus={actions.updateComplaintStatus}
            onSendWhatsAppNotice={actions.sendWhatsAppNotice}
          />
        );
    }
  }

  return (
    <AppShell
      sidebar={
        <Sidebar
          activeSection={section}
          onSelectSection={setSection}
          dataSource={dataset?.source}
          user={activeUser}
          onSignOut={() => {
            void handleSignOut();
          }}
        />
      }
      topbar={
        <Topbar
          search={search}
          onSearchChange={setSearch}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
        />
      }>
      {renderActiveSection()}
    </AppShell>
  );
}
