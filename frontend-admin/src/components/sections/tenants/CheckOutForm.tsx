'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { today } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import { moveOutTenant } from '@/services/ownerService';
import type { Invoice, Tenant } from '@/types/console';

interface CheckOutFormProps extends Pick<SectionProps, 'save'> {
  tenant: Tenant;
  invoices: Invoice[];
  onClose: () => void;
}

/** Sets the day a tenant leaves. The bed is free from then on. */
export function CheckOutForm({
  tenant,
  invoices,
  save,
  onClose,
}: CheckOutFormProps): React.JSX.Element {
  const [date, setDate] = useState(tenant.checkOutDate ?? today());
  const due = invoices
    .filter(i => i.tenantId === tenant.id)
    .reduce((sum, i) => sum + i.balanceDue, 0);

  return (
    <FormCard
      title={`Check out ${tenant.name}`}
      submitLabel={date > today() ? 'Plan check-out' : 'Check out now'}
      success={date > today() ? 'Check-out planned.' : 'Tenant checked out. The bed is free.'}
      onSubmit={() => save(() => moveOutTenant(tenant.propertyId, tenant.id, date))}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label="Leaving on"
          type="date"
          min={tenant.checkInDate}
          value={date}
          onChange={setDate}
          required
        />
      </div>
      <p className="cell-muted">
        {due > 0 ? `${formatInr(due)} is still unpaid.` : 'All bills are paid.'} Return the security
        deposit with the Deposit button.
      </p>
    </FormCard>
  );
}
