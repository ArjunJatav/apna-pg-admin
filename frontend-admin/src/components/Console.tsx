'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { AppShell } from '@/components/layout/AppShell';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { SettingsSection } from '@/components/sections/account/SettingsSection';
import { SubscriptionSection } from '@/components/sections/account/SubscriptionSection';
import { SupportSection } from '@/components/sections/account/SupportSection';
import { BillingSection } from '@/components/sections/BillingSection';
import { ComplaintsSection } from '@/components/sections/ComplaintsSection';
import { ExpensesSection } from '@/components/sections/ExpensesSection';
import { InventorySection } from '@/components/sections/InventorySection';
import { NoticesSection } from '@/components/sections/NoticesSection';
import { OverviewSection } from '@/components/sections/OverviewSection';
import { BroadcastsSection } from '@/components/sections/platform/BroadcastsSection';
import { PlansSection } from '@/components/sections/platform/PlansSection';
import { PlatformSettingsSection } from '@/components/sections/platform/PlatformSettingsSection';
import { TicketsSection } from '@/components/sections/platform/TicketsSection';
import { UsersSection } from '@/components/sections/platform/UsersSection';
import { PropertiesSection } from '@/components/sections/PropertiesSection';
import { ReportsSection } from '@/components/sections/ReportsSection';
import { TenantsSection } from '@/components/sections/TenantsSection';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { GlassCard } from '@/components/ui/GlassCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { useAuth } from '@/context/AuthContext';
import { filterDataset } from '@/domain/filterDataset';
import { capabilitiesOf, sectionsFor, type Section } from '@/domain/permissions';
import { useResource } from '@/hooks/useResource';
import { useTheme } from '@/hooks/useTheme';
import { fetchAppConfig, fetchDataset } from '@/services/consoleService';
import type { ConsoleUser, UserRole } from '@/types/auth';

type SectionMap = Partial<Record<Section, React.ComponentType<SectionProps>>>;

const SHARED_SECTIONS: SectionMap = {
  overview: OverviewSection,
  properties: PropertiesSection,
  inventory: InventorySection,
  tenants: TenantsSection,
  billing: BillingSection,
  expenses: ExpensesSection,
  complaints: ComplaintsSection,
  reports: ReportsSection,
};

const SECTIONS_BY_ROLE: Record<UserRole, SectionMap> = {
  pg_owner: {
    ...SHARED_SECTIONS,
    notices: NoticesSection,
    subscription: SubscriptionSection,
    support: SupportSection,
    settings: SettingsSection,
  },
  super_admin: {
    ...SHARED_SECTIONS,
    owners: UsersSection,
    plans: PlansSection,
    broadcasts: BroadcastsSection,
    support: TicketsSection,
    settings: PlatformSettingsSection,
  },
};

const SEARCHABLE: ReadonlySet<Section> = new Set([
  'properties',
  'owners',
  'tenants',
  'billing',
  'expenses',
  'complaints',
]);

/** Decides who is signed in, then opens their console. */
export function Console(): React.JSX.Element {
  const router = useRouter();
  const { user, isChecking, checkError, recheck } = useAuth();

  useEffect(() => {
    if (!isChecking && !user && !checkError) router.replace('/login');
  }, [isChecking, user, checkError, router]);

  if (user) return <SignedInConsole key={user.id} user={user} />;
  return (
    <AmbientBackdrop>
      <GlassCard className="auth-loading-card">
        <p>{checkError && !isChecking ? checkError : 'Opening Apna PG…'}</p>
        {checkError && !isChecking ? (
          <ActionButton variant="primary" onAction={recheck}>
            Try again
          </ActionButton>
        ) : null}
      </GlassCard>
    </AmbientBackdrop>
  );
}

function SignedInConsole({ user }: { user: ConsoleUser }): React.JSX.Element {
  const { signOut, closeOwnerAccount } = useAuth();
  const { themeMode, toggleTheme } = useTheme();
  const [section, setSection] = useState<Section>('overview');
  const [search, setSearch] = useState('');

  const loadDataset = useCallback(() => fetchDataset(user.role), [user.role]);
  const dataset = useResource(loadDataset);
  const config = useResource(fetchAppConfig);
  const { data, reload } = dataset;

  // Changes made in the app show up when the person comes back to this tab.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [reload]);

  const save = useCallback(
    async (change: () => Promise<unknown>) => {
      await change();
      await reload();
    },
    [reload],
  );

  const filtered = useMemo(() => data && filterDataset(data, search), [data, search]);
  const can = useMemo(() => capabilitiesOf(user), [user]);

  function openSection(next: Section) {
    setSection(next);
    setSearch('');
    document.querySelector('.main-col')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }

  const Active = sectionsFor(user).includes(section)
    ? SECTIONS_BY_ROLE[user.role][section]
    : OverviewSection;

  return (
    <AppShell
      sidebar={
        <Sidebar
          user={user}
          activeSection={section}
          onSelectSection={openSection}
          onSignOut={() => void signOut()}
        />
      }
      topbar={
        <Topbar
          search={SEARCHABLE.has(section) ? search : null}
          onSearchChange={setSearch}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
          onSignOut={() => void signOut()}
        />
      }>
      {user.isReadOnly ? (
        <div className="console-banner">
          <span>You are viewing {user.fullName}’s account. Nothing can be changed.</span>
          <ActionButton onAction={closeOwnerAccount}>Go back</ActionButton>
        </div>
      ) : null}
      {config.data?.maintenanceBanner ? (
        <div className="console-banner">{config.data.maintenanceBanner}</div>
      ) : null}
      <ResourceView resource={dataset}>
        {all =>
          Active ? (
            <Active
              user={user}
              can={can}
              data={filtered ?? all}
              all={all}
              search={search}
              save={save}
              onNavigate={openSection}
            />
          ) : null
        }
      </ResourceView>
    </AppShell>
  );
}
