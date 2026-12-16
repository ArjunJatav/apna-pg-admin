'use client';

import React from 'react';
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
import { useAdminConsole } from '@/hooks/useAdminConsole';
import { useTheme } from '@/hooks/useTheme';

/** Top-level Super Admin Console orchestrating layout, theme, and active section view. */
export function AdminConsole(): React.JSX.Element {
  const { themeMode, toggleTheme } = useTheme();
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
  } = useAdminConsole();

  function renderActiveSection(): React.JSX.Element | null {
    if (isLoading) {
      return <GlassCard className="glass-table-wrap">Loading Super Admin workspace...</GlassCard>;
    }

    if (error) {
      return <GlassCard className="glass-table-wrap">{error}</GlassCard>;
    }

    if (!filteredDataset) {
      return null;
    }

    switch (section) {
      case 'overview':
        return <OverviewSection metrics={metrics} properties={filteredDataset.properties} />;
      case 'properties':
        return (
          <PropertiesSection
            properties={filteredDataset.properties}
            onToggleArchive={actions.togglePropertyArchive}
          />
        );
      case 'owners':
        return (
          <OwnersSection owners={filteredDataset.owners} onCyclePlan={actions.cycleOwnerPlan} />
        );
      case 'tenants':
        return (
          <TenantsSection
            tenants={filteredDataset.tenants}
            onUpdateKyc={actions.setTenantKyc}
          />
        );
      case 'billing':
        return <BillingSection invoices={filteredDataset.invoices} />;
      case 'complaints':
        return (
          <ComplaintsSection
            complaints={filteredDataset.complaints}
            whatsAppLogs={filteredDataset.whatsAppLogs}
            onResolveComplaint={actions.resolveComplaint}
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
