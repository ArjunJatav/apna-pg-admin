'use client';

import React from 'react';
import { Figures } from '@/components/ui/Figures';
import { ResourceView } from '@/components/ui/ResourceView';
import { useResource } from '@/hooks/useResource';
import { formatInr } from '@/lib/formatters';
import { fetchStats } from '@/services/platformService';

/** Apna PG's own numbers: owners, sign-ups, plan income and support. */
export function PlatformStatsCard(): React.JSX.Element {
  const stats = useResource(fetchStats);
  return (
    <ResourceView resource={stats}>
      {data => (
        <Figures
          items={[
            { label: 'PG owners', value: data.owners },
            {
              label: `New owners, last ${data.ownerSignups.length} days`,
              value: data.ownerSignups.reduce((sum, day) => sum + day.count, 0),
            },
            { label: 'Suspended owners', value: data.suspendedOwners },
            { label: 'Tenants using the app', value: data.tenantAccounts },
            {
              label: 'Plan income this month',
              value: formatInr(data.subscriptionRevenueThisMonth),
            },
            { label: 'Open support tickets', value: data.openTickets },
          ]}
        />
      )}
    </ResourceView>
  );
}
