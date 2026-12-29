'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField } from '@/components/ui/Field';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useAuth } from '@/context/AuthContext';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { toLabel } from '@/lib/formatters';
import {
  deleteUser,
  exportUser,
  fetchUsers,
  revokeUserSessions,
  setUserStatus,
} from '@/services/platformService';
import type { AccountStatus } from '@/types/console';
import type { AppRole, AppUser } from '@/types/platform';

const SEARCH_DELAY_MS = 300;

/** Everyone with an Apna PG account. */
export function UsersSection({ can, all, search, save }: SectionProps): React.JSX.Element {
  const { openOwnerAccount } = useAuth();
  const [role, setRole] = useState<AppRole | ''>('owner');
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const [query, setQuery] = useState(search);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    () => fetchUsers({ search: query, role, status, page }),
    [query, role, status, page],
  );
  const users = useResource(load);
  const ownerOf = new Map(all.owners.map(owner => [owner.id, owner]));

  const change = async (action: () => Promise<unknown>) => {
    await save(action);
    await users.reload();
  };

  const columns: TableColumn<AppUser>[] = [
    {
      header: 'Name',
      render: u => (
        <>
          <div className="cell-strong">{u.name || 'No name yet'}</div>
          <div className="cell-muted">{u.organization}</div>
        </>
      ),
    },
    {
      header: 'Contact',
      render: u => (
        <>
          <div>{u.phone}</div>
          <div className="cell-muted">{u.email}</div>
        </>
      ),
    },
    { header: 'Type', render: u => (u.role ? toLabel(u.role) : 'Not chosen') },
    {
      header: 'PG',
      render: u => {
        const owner = ownerOf.get(u.id);
        return owner ? (
          <>
            <div>{owner.plan} plan</div>
            <div className="cell-muted">
              {owner.propertiesCount} properties · {owner.totalBeds} beds
            </div>
          </>
        ) : (
          '—'
        );
      },
    },
    { header: 'Joined', render: u => formatDate(u.createdAt) },
    { header: 'Status', render: u => <StatusChip status={u.status} /> },
  ];
  if (can.canManageUsers) {
    columns.push({
      header: 'Actions',
      render: u => {
        const name = u.name || u.phone;
        const isActive = u.status === 'active';
        return (
          <div className="table-actions">
            {u.role === 'owner' ? (
              <ActionButton variant="primary" onAction={() => openOwnerAccount(u.id)}>
                View account
              </ActionButton>
            ) : null}
            <ActionButton
              confirm={isActive ? `Suspend ${name}? They are signed out at once.` : undefined}
              success={isActive ? 'Account suspended.' : 'Account active again.'}
              onAction={() => change(() => setUserStatus(u.id, isActive ? 'suspended' : 'active'))}>
              {isActive ? 'Suspend' : 'Activate'}
            </ActionButton>
            <ActionButton
              confirm={`Sign ${name} out of every device?`}
              success="Signed out everywhere."
              onAction={() => revokeUserSessions(u.id)}>
              Sign out
            </ActionButton>
            <ActionButton success="Data downloaded." onAction={() => exportUser(u.id)}>
              Export
            </ActionButton>
            <ActionButton
              variant="danger"
              confirm={`Delete ${name}? Their personal details are erased for good.`}
              success="Account deleted."
              onAction={() => change(() => deleteUser(u.id))}>
              Delete
            </ActionButton>
          </div>
        );
      },
    });
  }

  return (
    <>
      <div className="section-filter-bar">
        <SelectField
          label="Type"
          value={role}
          onChange={value => {
            setRole(value);
            setPage(1);
          }}
          options={[
            { value: 'owner', label: 'Owners' },
            { value: 'tenant', label: 'Tenants' },
            { value: '', label: 'Everyone' },
          ]}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={value => {
            setStatus(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Any' },
            { value: 'active', label: 'Active' },
            { value: 'suspended', label: 'Suspended' },
          ]}
        />
      </div>
      <ResourceView resource={users}>
        {({ items, total, limit }) => (
          <DataTable
            title={`Accounts (${total})`}
            rows={items}
            columns={columns}
            emptyMessage="Nobody matches."
            serverPager={{
              page,
              pageCount: Math.max(1, Math.ceil(total / limit)),
              onChange: setPage,
            }}
          />
        )}
      </ResourceView>
    </>
  );
}
