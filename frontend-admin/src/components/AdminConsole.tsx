'use client';

import React, { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { AppShell } from '@/components/layout/AppShell';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { BillingSection } from '@/components/sections/BillingSection';
import { ComplaintsSection } from '@/components/sections/ComplaintsSection';
import { ExpensesSection } from '@/components/sections/ExpensesSection';
import { InventorySection } from '@/components/sections/InventorySection';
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
    mutationError,
    reload,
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
      return (
        <GlassCard className="glass-table-wrap">
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
          <button type="button" className="primary-btn action-btn-sm" onClick={() => void reload()}>
            Retry loading data
          </button>
        </GlassCard>
      );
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
            userName={activeUser.fullName}
            dataset={filteredDataset}
            onNavigate={setSection}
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
            onUpdateProperty={actions.editProperty}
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
      case 'inventory':
        return (
          <InventorySection
            dataset={dataset}
            capabilities={capabilities}
            onAddBuilding={actions.addBuilding}
            onUpdateBuilding={actions.editBuilding}
            onAddFloor={actions.addFloor}
            onUpdateFloor={actions.editFloor}
            onAddRoom={actions.addRoom}
            onUpdateRoom={actions.editRoom}
            onAddBed={actions.addBed}
            onUpdateBed={actions.editBed}
          />
        );
      case 'tenants':
        return (
          <TenantsSection
            tenants={filteredDataset.tenants}
            properties={dataset.properties}
            buildings={dataset.buildings}
            floors={dataset.floors}
            rooms={dataset.rooms}
            beds={dataset.beds}
            capabilities={capabilities}
            onUpdateKyc={actions.setTenantKyc}
            onAddTenant={actions.addTenant}
            onCheckIn={actions.checkInTenant}
            onCheckOut={actions.checkOutTenant}
          />
        );
      case 'billing':
        return (
          <BillingSection
            invoices={filteredDataset.invoices}
            properties={dataset.properties}
            capabilities={capabilities}
            onGenerateInvoices={actions.generateInvoices}
            onRecordPayment={actions.recordPayment}
          />
        );
      case 'expenses':
        return (
          <ExpensesSection
            expenses={filteredDataset.expenses}
            properties={dataset.properties}
            capabilities={capabilities}
            onAddExpense={actions.addExpense}
            onUpdateExpense={actions.editExpense}
            onVoidExpense={actions.voidExpense}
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
      <>
        {mutationError ? (
          <div className="auth-alert auth-alert-error" role="alert">
            {mutationError}
          </div>
        ) : null}
        {renderActiveSection()}
      </>
    </AppShell>
  );
}
