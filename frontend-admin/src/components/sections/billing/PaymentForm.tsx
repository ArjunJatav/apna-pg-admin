'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { SelectField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { formatMonth, today } from '@/lib/dates';
import { newIdempotencyKey } from '@/lib/api/client';
import { formatInr } from '@/lib/formatters';
import { recordPayment } from '@/services/ownerService';
import type { Invoice, PaymentMode } from '@/types/console';

const MODES: { value: PaymentMode; label: string }[] = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank transfer' },
];

interface PaymentFormProps extends Pick<SectionProps, 'save'> {
  invoice: Invoice;
  onClose: () => void;
}

export function PaymentForm({ invoice, save, onClose }: PaymentFormProps): React.JSX.Element {
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [lateFee, setLateFee] = useState('');
  const [mode, setMode] = useState<PaymentMode>('upi');
  const [reference, setReference] = useState('');
  const [receivedOn, setReceivedOn] = useState(today());
  const [key] = useState(newIdempotencyKey);

  const submit = () =>
    save(() =>
      recordPayment(
        invoice.propertyId,
        {
          tenantId: invoice.tenantId,
          month: invoice.billingMonth,
          amount: Number(amount),
          lateFee: lateFee ? Number(lateFee) : undefined,
          mode,
          reference,
          receivedOn,
        },
        key,
      ),
    );

  return (
    <FormCard
      title={`Payment from ${invoice.tenantName}`}
      submitLabel="Save payment"
      success="Payment saved."
      onSubmit={submit}
      onClose={onClose}>
      <p className="cell-muted">
        {formatMonth(invoice.billingMonth)} · {formatInr(invoice.balanceDue)} unpaid
      </p>
      <div className="inline-form-grid">
        <TextField
          label="Amount received (₹)"
          type="number"
          min={1}
          max={invoice.balanceDue + Number(lateFee)}
          value={amount}
          onChange={setAmount}
          required
        />
        <TextField
          label="Late fee to add (₹)"
          type="number"
          min={0}
          value={lateFee}
          onChange={setLateFee}
        />
        <SelectField label="Paid by" value={mode} onChange={setMode} options={MODES} />
        <TextField
          label="Received on"
          type="date"
          max={today()}
          value={receivedOn}
          onChange={setReceivedOn}
          required
        />
        <TextField
          label="UPI or bank reference"
          value={reference}
          onChange={setReference}
          maxLength={80}
        />
      </div>
    </FormCard>
  );
}
