'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { CheckOutForm } from '@/components/sections/tenants/CheckOutForm';
import { DepositCard } from '@/components/sections/tenants/DepositCard';
import { RejectKycForm } from '@/components/sections/tenants/RejectKycForm';
import { TenantForm } from '@/components/sections/tenants/TenantForm';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatDate } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import { checkInTenant } from '@/services/ownerService';
import { setTenantKyc } from '@/services/platformService';
import type { Tenant } from '@/types/console';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Staying' },
  { value: 'upcoming', label: 'Joining soon' },
  { value: 'inactive', label: 'Left' },
  { value: 'kyc_pending', label: 'ID check pending' },
] as const;

const STATUS_LABEL = { active: 'Staying', upcoming: 'Joining soon', inactive: 'Left' };

type OpenForm = { kind: 'add' } | { kind: 'checkOut' | 'deposit' | 'reject'; tenant: Tenant };

/** The tenant list. Owners add, check in and check out; admins review IDs. */
export function TenantsSection({ can, data, all, save }: SectionProps): React.JSX.Element {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('all');
  const [form, setForm] = useState<OpenForm | null>(null);
  const close = () => setForm(null);

  const tenants = data.tenants.filter(t => {
    if (filter === 'all') return true;
    return filter === 'kyc_pending' ? t.kycStatus === 'pending' : t.status === filter;
  });

  const columns: TableColumn<Tenant>[] = [
    {
      header: 'Tenant',
      render: t => (
        <>
          <div className="cell-strong">{t.name}</div>
          <div className="cell-muted">{t.phone}</div>
        </>
      ),
    },
    {
      header: 'Bed',
      render: t => (
        <>
          <div>{t.propertyName}</div>
          <div className="cell-muted">{t.roomBed}</div>
        </>
      ),
    },
    { header: 'Rent', render: t => formatInr(t.monthlyRent) },
    {
      header: 'Stay',
      render: t => (
        <>
          <StatusChip
            status={t.status === 'inactive' ? 'left' : t.status}
            label={STATUS_LABEL[t.status]}
          />
          <div className="cell-muted">
            {formatDate(t.checkInDate)}
            {t.checkOutDate ? ` to ${formatDate(t.checkOutDate)}` : ''}
          </div>
        </>
      ),
    },
    {
      header: 'ID check',
      render: t => (
        <>
          <StatusChip status={t.kycStatus} />
          <div className="cell-muted">{t.idMasked || 'No ID added'}</div>
        </>
      ),
    },
  ];
  if (can.canManagePg) {
    columns.push({
      header: 'Actions',
      render: tenant => (
        <div className="table-actions">
          {tenant.status === 'upcoming' ? (
            <ActionButton
              variant="primary"
              confirm={`Check in ${tenant.name} today?`}
              success="Tenant checked in."
              onAction={() => save(() => checkInTenant(tenant.propertyId, tenant.id))}>
              Check in
            </ActionButton>
          ) : null}
          <ActionButton onAction={() => setForm({ kind: 'deposit', tenant })}>Deposit</ActionButton>
          {tenant.status === 'inactive' ? null : (
            <ActionButton onAction={() => setForm({ kind: 'checkOut', tenant })}>
              Check out
            </ActionButton>
          )}
        </div>
      ),
    });
  }
  if (can.canVerifyKyc) {
    columns.push({
      header: 'Actions',
      render: tenant => (
        <div className="table-actions">
          {tenant.kycStatus === 'verified' ? null : (
            <ActionButton
              variant="primary"
              success="ID marked as verified."
              onAction={() => save(() => setTenantKyc(tenant.id, 'verified'))}>
              Verify
            </ActionButton>
          )}
          {tenant.kycStatus === 'rejected' ? null : (
            <ActionButton onAction={() => setForm({ kind: 'reject', tenant })}>Reject</ActionButton>
          )}
        </div>
      ),
    });
  }

  return (
    <>
      {form?.kind === 'add' ? <TenantForm all={all} save={save} onClose={close} /> : null}
      {form?.kind === 'checkOut' ? (
        <CheckOutForm
          key={form.tenant.id}
          tenant={form.tenant}
          invoices={all.invoices}
          save={save}
          onClose={close}
        />
      ) : null}
      {form?.kind === 'deposit' ? (
        <DepositCard key={form.tenant.id} tenant={form.tenant} onClose={close} />
      ) : null}
      {form?.kind === 'reject' ? (
        <RejectKycForm key={form.tenant.id} tenant={form.tenant} save={save} onClose={close} />
      ) : null}
      <FilterBar label="Filter tenants" value={filter} options={FILTERS} onChange={setFilter} />
      <DataTable
        title="Tenants"
        rows={tenants}
        columns={columns}
        emptyMessage="No tenants here."
        headerAction={
          can.canManagePg ? (
            <ActionButton variant="primary" onAction={() => setForm({ kind: 'add' })}>
              <Plus size={13} /> Add tenant
            </ActionButton>
          ) : null
        }
      />
    </>
  );
}
