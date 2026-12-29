'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { formatMonth } from '@/lib/dates';
import { newIdempotencyKey } from '@/lib/api/client';
import { formatInr } from '@/lib/formatters';
import { postElectricityBill, previewElectricity } from '@/services/ownerService';
import type { Property } from '@/types/console';

interface ElectricityFormProps extends Pick<SectionProps, 'save'> {
  property: Property;
  month: string;
  onClose: () => void;
}

/** Works out the bill from the meter and splits it equally between current tenants. */
export function ElectricityForm({
  property,
  month,
  save,
  onClose,
}: ElectricityFormProps): React.JSX.Element {
  const [previous, setPrevious] = useState('');
  const [current, setCurrent] = useState('');
  const [rate, setRate] = useState('');
  const [key] = useState(newIdempotencyKey);

  const units = Number(current) - Number(previous);
  const totalAmount = units > 0 ? Math.round(units * Number(rate)) : 0;

  async function submit() {
    if (totalAmount < 1) throw new Error('The new reading must be higher than the old one.');
    const bill = { billingMonth: month, totalAmount };
    const shares = await previewElectricity(property.id, bill);
    if (!shares.length) throw new Error('This property has no current tenants.');
    await save(() =>
      postElectricityBill(
        property.id,
        {
          ...bill,
          meterReadingNote: `${previous} to ${current} at ₹${rate} per unit`,
          shares: shares.map(({ tenantId, shareAmount }) => ({ tenantId, shareAmount })),
        },
        key,
      ),
    );
  }

  return (
    <FormCard
      title={`${property.name}: electricity for ${formatMonth(month)}`}
      submitLabel="Add to bills"
      success="Electricity added to every tenant’s bill."
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label="Old meter reading"
          type="number"
          min={0}
          step="any"
          value={previous}
          onChange={setPrevious}
          required
        />
        <TextField
          label="New meter reading"
          type="number"
          min={0}
          step="any"
          value={current}
          onChange={setCurrent}
          required
        />
        <TextField
          label="Rate per unit (₹)"
          type="number"
          min={0}
          step="any"
          value={rate}
          onChange={setRate}
          required
        />
      </div>
      <p className="cell-muted">
        Total: {formatInr(totalAmount)}, split equally between current tenants. Each split is added
        to the bills, so enter a meter bill only once.
      </p>
    </FormCard>
  );
}
