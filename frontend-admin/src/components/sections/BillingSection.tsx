import React, { useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewPaymentInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getInvoiceStatusMeta } from '@/lib/formatters';
import type { AdminInvoice, AdminProperty, PaymentMethod } from '@/types/admin';

interface BillingSectionProps {
  invoices: AdminInvoice[];
  properties: AdminProperty[];
  capabilities: RoleCapabilities;
  onGenerateInvoices: (propertyId: string, billingMonth: string) => void | Promise<boolean>;
  onRecordPayment: (payload: NewPaymentInput) => void | Promise<boolean>;
}

/** Displays monthly tenant invoices with PG Owner payment recording controls. */
export function BillingSection({
  invoices,
  properties,
  capabilities,
  onGenerateInvoices,
  onRecordPayment,
}: BillingSectionProps): React.JSX.Element {
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const [billingMonth, setBillingMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [paymentReference, setPaymentReference] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminInvoice['status']>('all');
  const [previousReading, setPreviousReading] = useState('');
  const [currentReading, setCurrentReading] = useState('');
  const [unitRate, setUnitRate] = useState('');
  const [billPreview, setBillPreview] = useState(false);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const selectedInvoice = invoices.find(invoice => invoice.id === selectedInvoiceId);
  const filteredByMonth = useMemo(
    () => invoices.filter(invoice =>
      (!propertyId || invoice.propertyId === propertyId)
      && (!billingMonth || invoice.billingMonth === billingMonth)
      && (statusFilter === 'all' || invoice.status === statusFilter)),
    [billingMonth, invoices, propertyId, statusFilter],
  );
  const billed = filteredByMonth.reduce((sum, invoice) => sum + invoice.rent + invoice.electricity + invoice.mess, 0);
  const collected = filteredByMonth.reduce((sum, invoice) => sum + invoice.paidAmount, 0);
  const pending = filteredByMonth.reduce((sum, invoice) => sum + invoice.balanceDue, 0);
  const overdue = filteredByMonth
    .filter(invoice => invoice.status === 'overdue')
    .reduce((sum, invoice) => sum + invoice.balanceDue, 0);

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const previous = Number(previousReading);
    const current = Number(currentReading);
    const rate = Number(unitRate);
    if (
      previousReading && currentReading && (
        !Number.isFinite(previous) ||
        !Number.isFinite(current) ||
        !Number.isFinite(rate) ||
        current < previous ||
        rate < 0
      )
    ) return;
    if (propertyId && billingMonth) {
      await onGenerateInvoices(propertyId, billingMonth);
    }
  }

  async function handlePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInvoice) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > selectedInvoice.balanceDue) return;
    const saved = await onRecordPayment({
      invoiceId: selectedInvoice.id,
      propertyId: selectedInvoice.propertyId,
      amount,
      method: paymentMethod,
      reference: paymentReference.trim(),
      receivedAt: `${paymentDate}T12:00:00+05:30`,
      recordedBy: 'Owner',
    });
    if (saved !== false) {
      setSelectedInvoiceId('');
      setPaymentAmount('');
      setPaymentReference('');
    }
  }

  const columns = useMemo<Array<TableColumn<AdminInvoice>>>(() => {
    const base: Array<TableColumn<AdminInvoice>> = [
      { key: 'tenant', header: 'Tenant', cellClassName: 'cell-strong', render: i => i.tenantName },
      { key: 'property', header: 'Property', render: i => i.propertyName },
      { key: 'month', header: 'Month', render: i => i.billingMonth },
      { key: 'rent', header: 'Rent', render: i => formatInr(i.rent) },
      { key: 'electricity', header: 'Electricity', render: i => formatInr(i.electricity) },
      { key: 'mess', header: 'Mess', render: i => formatInr(i.mess) },
      { key: 'paid', header: 'Paid', render: i => formatInr(i.paidAmount) },
      {
        key: 'balance',
        header: 'Balance',
        cellClassName: 'cell-strong',
        render: i => formatInr(i.balanceDue),
      },
      {
        key: 'status',
        header: 'Status',
        render: i => {
          const meta = getInvoiceStatusMeta(i.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
    ];

    if (capabilities.canRecordInvoicePayment) {
      base.push({
        key: 'action',
        header: 'Collection',
        render: i =>
          i.balanceDue > 0 ? (
            <div className="table-actions">
              <button type="button" className="glass-pill action-btn-sm"
                onClick={() => { setSelectedInvoiceId(i.id); setPaymentAmount(String(i.balanceDue)); }}>
                Record payment
              </button>
              <button type="button" className="glass-pill action-btn-sm"
                onClick={() => window.open(`mailto:?subject=Rent reminder ${i.tenantName}&body=Pending balance: ${formatInr(i.balanceDue)}`, '_blank')}>
                Send reminder
              </button>
            </div>
          ) : (
            'Settled'
          ),
      });
    }

    return base;
  }, [capabilities.canRecordInvoicePayment]);

  return (
    <>
      <div className="billing-summary-grid">
        <div><span>Billed</span><strong>{formatInr(billed)}</strong></div>
        <div><span>Collected</span><strong>{formatInr(collected)}</strong></div>
        <div><span>Pending</span><strong>{formatInr(pending)}</strong></div>
        <div><span>Overdue</span><strong className="text-negative">{formatInr(overdue)}</strong></div>
      </div>
      {capabilities.canRecordInvoicePayment ? (
        <GlassCard className="inline-form-card">
          <h2 className="section-title">Generate Monthly Rent</h2>
          <form className="inventory-add-form" onSubmit={event => void handleGenerate(event)}>
            <select
              className="glass-input"
              aria-label="Property for invoice generation"
              value={propertyId}
              onChange={event => setPropertyId(event.target.value)}
              required>
              {properties.map(property => (
                <option key={property.id} value={property.id}>{property.name}</option>
              ))}
            </select>
            <input
              className="glass-input"
              type="month"
              value={billingMonth}
              onChange={event => setBillingMonth(event.target.value)}
              required
            />
            <input className="glass-input" type="number" min="0" step="0.01"
              value={previousReading} onChange={event => setPreviousReading(event.target.value)}
              placeholder="Previous meter reading" aria-label="Previous meter reading" />
            <input className="glass-input" type="number" min="0" step="0.01"
              value={currentReading} onChange={event => setCurrentReading(event.target.value)}
              placeholder="Current meter reading" aria-label="Current meter reading" />
            <input className="glass-input" type="number" min="0" step="0.01"
              value={unitRate} onChange={event => setUnitRate(event.target.value)}
              placeholder="Electricity unit rate" aria-label="Electricity unit rate" />
            {previousReading && currentReading && Number(currentReading) >= Number(previousReading) ? (
              <p className="inventory-room-bed-note">
                Electricity preview: {formatInr((Number(currentReading) - Number(previousReading)) * Number(unitRate || 0))}
              </p>
            ) : previousReading && currentReading ? (
              <p className="auth-alert auth-alert-error" role="alert">
                Current reading cannot be lower than the previous reading.
              </p>
            ) : null}
            <button type="submit" className="primary-btn action-btn-sm">
              Generate invoices
            </button>
          </form>
        </GlassCard>
      ) : null}
      {selectedInvoice && capabilities.canRecordInvoicePayment ? (
        <GlassCard className="inline-form-card">
          <h2 className="section-title">Record Payment · {selectedInvoice.tenantName}</h2>
          <form className="inventory-add-form" onSubmit={event => void handlePayment(event)}>
            <input
              className="glass-input"
              type="number"
              min="0.01"
              max={selectedInvoice.balanceDue}
              step="0.01"
              value={paymentAmount}
              onChange={event => setPaymentAmount(event.target.value)}
              required
            />
            <input className="glass-input" type="date" value={paymentDate}
              onChange={event => setPaymentDate(event.target.value)} aria-label="Payment date" required />
            <select
              className="glass-input"
              value={paymentMethod}
              onChange={event => setPaymentMethod(event.target.value as PaymentMethod)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank transfer</option>
            </select>
            <input
              className="glass-input"
              value={paymentReference}
              onChange={event => setPaymentReference(event.target.value)}
              placeholder="Reference (optional)"
            />
            <button type="submit" className="primary-btn action-btn-sm">
              Save payment
            </button>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => setSelectedInvoiceId('')}>
              Cancel
            </button>
          </form>
        </GlassCard>
      ) : null}
      <div className="section-filter-bar" aria-label="Invoice status filters">
        {([
          ['all', 'All'],
          ['paid', 'Paid'],
          ['partial', 'Partial'],
          ['due', 'Pending'],
          ['overdue', 'Overdue'],
        ] as const).map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={`glass-pill action-btn-sm ${statusFilter === value ? 'active' : ''}`}
            onClick={() => setStatusFilter(value)}>
            {label}
          </button>
        ))}
      </div>
      <DataTable
        title="Monthly Invoices (Rent + Electricity + Mess)"
        rows={filteredByMonth}
        columns={columns}
        getRowKey={i => i.id}
        headerAction={
          <button type="button" className="glass-pill action-btn-sm"
            onClick={() => {
              const csv = ['Tenant,Property,Month,Total,Paid,Balance,Status',
                ...filteredByMonth.map(i => [
                  i.tenantName, i.propertyName, i.billingMonth,
                  i.rent + i.electricity + i.mess, i.paidAmount, i.balanceDue, i.status,
                ].join(','))].join('\n');
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `rent-bills-${billingMonth}.csv`;
              link.click();
              URL.revokeObjectURL(url);
            }}>Export Excel</button>
        }
        emptyMessage="No invoices match your search."
      />
    </>
  );
}
