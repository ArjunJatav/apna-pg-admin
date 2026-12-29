'use client';

import React, { useCallback, useState } from 'react';
import { AddAdminForm } from '@/components/sections/platform/AddAdminForm';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/dates';
import { toLabel } from '@/lib/formatters';
import { fetchAppConfig } from '@/services/consoleService';
import { fetchAdmins, fetchAuditLog, saveBanner, setAdminActive } from '@/services/platformService';
import type { AdminMember, AuditEntry } from '@/types/platform';

const AUDIT_COLUMNS: TableColumn<AuditEntry>[] = [
  { header: 'When', render: a => formatDateTime(a.createdAt) },
  { header: 'Who', cellClassName: 'cell-strong', render: a => a.actorName },
  { header: 'What', render: a => a.summary },
];

/** The banner, the Apna PG team, and a record of every change. */
export function PlatformSettingsSection({ user }: SectionProps): React.JSX.Element {
  const config = useResource(fetchAppConfig);
  const admins = useResource(fetchAdmins);
  const [isAdding, setIsAdding] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const loadAudit = useCallback(() => fetchAuditLog(auditPage), [auditPage]);
  const audit = useResource(loadAudit);

  const adminColumns: TableColumn<AdminMember>[] = [
    {
      header: 'Name',
      render: a => (
        <>
          <div className="cell-strong">{a.name}</div>
          <div className="cell-muted">{a.email}</div>
        </>
      ),
    },
    { header: 'Role', render: a => toLabel(a.role) },
    {
      header: 'Last sign-in',
      render: a => (a.lastLoginAt ? formatDateTime(a.lastLoginAt) : 'Never'),
    },
    {
      header: 'Status',
      render: a => <StatusChip status={a.isActive ? 'active' : 'switched_off'} />,
    },
    {
      header: 'Actions',
      render: a =>
        a.id === user.id ? (
          'You'
        ) : (
          <ActionButton
            confirm={a.isActive ? `Stop ${a.name} from signing in?` : undefined}
            success="Admin updated."
            onAction={async () => {
              await setAdminActive(a.id, !a.isActive);
              await admins.reload();
            }}>
            {a.isActive ? 'Switch off' : 'Switch on'}
          </ActionButton>
        ),
    },
  ];

  return (
    <>
      <ResourceView resource={config}>
        {({ maintenanceBanner }) => <BannerForm banner={maintenanceBanner ?? ''} />}
      </ResourceView>
      {isAdding ? (
        <AddAdminForm onSaved={admins.reload} onClose={() => setIsAdding(false)} />
      ) : null}
      <ResourceView resource={admins}>
        {rows => (
          <DataTable
            title="Apna PG team"
            rows={rows}
            columns={adminColumns}
            headerAction={
              <ActionButton variant="primary" onAction={() => setIsAdding(true)}>
                Add admin
              </ActionButton>
            }
          />
        )}
      </ResourceView>
      <ResourceView resource={audit}>
        {({ items, total, limit }) => (
          <DataTable
            title="Activity record"
            rows={items}
            columns={AUDIT_COLUMNS}
            serverPager={{
              page: auditPage,
              pageCount: Math.max(1, Math.ceil(total / limit)),
              onChange: setAuditPage,
            }}
          />
        )}
      </ResourceView>
    </>
  );
}

function BannerForm({ banner }: { banner: string }): React.JSX.Element {
  const [text, setText] = useState(banner);
  return (
    <FormCard
      title="Banner"
      submitLabel="Save banner"
      success={text.trim() ? 'Banner is showing to everyone.' : 'Banner removed.'}
      onSubmit={() => saveBanner(text)}>
      <TextField
        label="Shown at the top of the app and this website"
        hint="Leave empty to remove it."
        value={text}
        onChange={setText}
        maxLength={200}
        placeholder="We are down for maintenance tonight, 1 to 2 AM."
      />
    </FormCard>
  );
}
