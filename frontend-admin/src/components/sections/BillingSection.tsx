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
  const selectedInvoice = invoices.find(invoice => invoice.id === selectedInvoiceId);

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      receivedAt: new Date().toISOString(),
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
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => {
                setSelectedInvoiceId(i.id);
                setPaymentAmount(String(i.balanceDue));
              }}>
              Record payment
            </button>
          ) : (
            'Settled'
          ),
      });
    }

    return base;
  }, [capabilities.canRecordInvoicePayment]);

  return (
    <>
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
      <DataTable
        title="Monthly Invoices (Rent + Electricity + Mess)"
        rows={invoices}
        columns={columns}
        getRowKey={i => i.id}
        emptyMessage="No invoices match your search."
      />
    </>
  );
}
