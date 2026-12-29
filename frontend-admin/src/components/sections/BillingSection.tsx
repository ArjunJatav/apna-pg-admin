'use client';

import React, { useState } from 'react';
import { FilePlus2, Zap } from 'lucide-react';
import { ElectricityForm } from '@/components/sections/billing/ElectricityForm';
import { PaymentForm } from '@/components/sections/billing/PaymentForm';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField, TextField, toOptions } from '@/components/ui/Field';
import { Figures } from '@/components/ui/Figures';
import { FilterBar } from '@/components/ui/FilterBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { useToast } from '@/components/ui/Toast';
import { currentMonth, formatDate } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import { openWhenReady } from '@/lib/whatsapp';
import { createReminder, generateInvoices } from '@/services/ownerService';
import type { Invoice } from '@/types/console';

const ALL = 'all';

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Part paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'overdue', label: 'Overdue' },
] as const;

const totalOf = (i: Invoice) => i.rent + i.electricity + i.mess + i.lateFee;

/** Monthly bills: create them, collect payments, remind, and split electricity. */
export function BillingSection({ can, data, all, save }: SectionProps): React.JSX.Element {
  const { showSuccess } = useToast();
  const [propertyId, setPropertyId] = useState(ALL);
  const [month, setMonth] = useState(currentMonth());
  const [status, setStatus] = useState<(typeof STATUSES)[number]['value']>('all');
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [isSplitting, setIsSplitting] = useState(false);

  const property = all.properties.find(p => p.id === propertyId && p.status === 'active');
  const monthInvoices = data.invoices.filter(
    i => i.billingMonth === month && (propertyId === ALL || i.propertyId === propertyId),
  );
  const invoices = monthInvoices.filter(i => status === 'all' || i.status === status);
  const total = (amountOf: (invoice: Invoice) => number) =>
    formatInr(monthInvoices.reduce((sum, i) => sum + amountOf(i), 0));

  async function generate(id: string) {
    const { createdCount } = await generateInvoices(id, month);
    showSuccess(
      createdCount ? `${createdCount} bills created.` : 'Every tenant already has a bill.',
    );
  }

  const columns: TableColumn<Invoice>[] = [
    {
      header: 'Tenant',
      render: i => (
        <>
          <div className="cell-strong">{i.tenantName}</div>
          <div className="cell-muted">{i.propertyName}</div>
        </>
      ),
    },
    { header: 'Rent', render: i => formatInr(i.rent) },
    { header: 'Electricity', render: i => formatInr(i.electricity) },
    { header: 'Mess', render: i => formatInr(i.mess) },
    { header: 'Late fee', render: i => formatInr(i.lateFee) },
    { header: 'Total', cellClassName: 'cell-strong', render: i => formatInr(totalOf(i)) },
    { header: 'Paid', render: i => formatInr(i.paidAmount) },
    { header: 'Balance', cellClassName: 'cell-strong', render: i => formatInr(i.balanceDue) },
    {
      header: 'Status',
      render: i => (
        <>
          <StatusChip status={i.status} />
          <div className="cell-muted">Due {formatDate(i.dueDate)}</div>
        </>
      ),
    },
  ];
  if (can.canManagePg) {
    columns.push({
      header: 'Actions',
      render: i =>
        i.balanceDue > 0 ? (
          <div className="table-actions">
            <ActionButton variant="primary" onAction={() => setPaying(i)}>
              Record payment
            </ActionButton>
            <ActionButton
              onAction={() =>
                openWhenReady(async () => (await createReminder(i.propertyId, i.id)).whatsAppUrl)
              }>
              Remind
            </ActionButton>
          </div>
        ) : (
          '—'
        ),
    });
  }

  return (
    <>
      <GlassCard className="inline-form-card">
        <div className="inline-form-grid">
          <SelectField
            label="Property"
            value={propertyId}
            onChange={setPropertyId}
            options={[{ value: ALL, label: 'All properties' }, ...toOptions(all.properties)]}
          />
          <TextField
            label="Month"
            type="month"
            value={month}
            onChange={value => setMonth(value || currentMonth())}
          />
        </div>
        {can.canManagePg ? (
          <div className="table-actions">
            <ActionButton
              variant="primary"
              disabled={!property}
              onAction={() => property && save(() => generate(property.id))}>
              <FilePlus2 size={13} /> Create this month’s bills
            </ActionButton>
            <ActionButton disabled={!property} onAction={() => setIsSplitting(true)}>
              <Zap size={13} /> Split electricity bill
            </ActionButton>
            {property ? null : (
              <span className="cell-muted">Choose one active property to create bills.</span>
            )}
          </div>
        ) : null}
      </GlassCard>
      <Figures
        items={[
          { label: 'Billed', value: total(totalOf) },
          { label: 'Collected', value: total(i => i.paidAmount) },
          { label: 'Balance', value: total(i => i.balanceDue) },
          {
            label: 'Overdue',
            value: total(i => (i.status === 'overdue' ? i.balanceDue : 0)),
            isNegative: true,
          },
        ]}
      />
      {isSplitting && property ? (
        <ElectricityForm
          key={`${property.id}-${month}`}
          property={property}
          month={month}
          save={save}
          onClose={() => setIsSplitting(false)}
        />
      ) : null}
      {paying ? (
        <PaymentForm key={paying.id} invoice={paying} save={save} onClose={() => setPaying(null)} />
      ) : null}
      <FilterBar label="Bill status" value={status} options={STATUSES} onChange={setStatus} />
      <DataTable
        title="Bills"
        rows={invoices}
        columns={columns}
        emptyMessage="No bills for this month."
      />
    </>
  );
}
