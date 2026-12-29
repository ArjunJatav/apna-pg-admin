'use client';

import React, { useCallback, useState } from 'react';
import { SelectField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { newIdempotencyKey } from '@/lib/api/client';
import { formatInr } from '@/lib/formatters';
import { fetchDeposits, recordDeposit } from '@/services/ownerService';
import type { Tenant } from '@/types/console';
import type { DepositTransaction, DepositType } from '@/types/owner';

const TYPES: { value: DepositType; label: string }[] = [
  { value: 'refund', label: 'Returned to tenant' },
  { value: 'deduction', label: 'Kept for damage or dues' },
  { value: 'deposit', label: 'Received from tenant' },
];

const LABEL_BY_TYPE: Record<DepositType, string> = {
  deposit: 'Received',
  refund: 'Returned',
  deduction: 'Kept',
};

interface DepositCardProps {
  tenant: Tenant;
  onClose: () => void;
}

/** One tenant's deposit: its history, what is left, and a form for the next entry. */
export function DepositCard({ tenant, onClose }: DepositCardProps): React.JSX.Element {
  const load = useCallback(async () => {
    const deposits = await fetchDeposits(tenant.propertyId);
    return deposits.find(d => d.tenantId === tenant.id)?.transactions ?? [];
  }, [tenant]);
  const history = useResource(load);

  return (
    <ResourceView resource={history}>
      {transactions => (
        <DepositForm tenant={tenant} transactions={transactions} onClose={onClose} />
      )}
    </ResourceView>
  );
}

interface DepositFormProps extends DepositCardProps {
  transactions: DepositTransaction[];
}

function DepositForm({ tenant, transactions, onClose }: DepositFormProps): React.JSX.Element {
  const held = transactions.reduce(
    (sum, t) => (t.type === 'deposit' ? sum + t.amount : sum - t.amount),
    0,
  );
  const [type, setType] = useState<DepositType>(held > 0 ? 'refund' : 'deposit');
  const [amount, setAmount] = useState(held > 0 ? String(held) : '');
  const [reason, setReason] = useState('');
  const [key] = useState(newIdempotencyKey);

  const submit = () =>
    recordDeposit(
      tenant.propertyId,
      {
        tenantId: tenant.id,
        type,
        amount: Number(amount),
        reason,
      },
      key,
    );

  return (
    <FormCard
      title={`Deposit of ${tenant.name}: ${formatInr(held)} held`}
      submitLabel="Save entry"
      success="Deposit entry saved."
      onSubmit={submit}
      onClose={onClose}>
      {transactions.length ? (
        <ul className="plain-list">
          {transactions.map(t => (
            <li key={t.id}>
              <span>
                {formatDate(t.date)} · {LABEL_BY_TYPE[t.type]}
                {t.reason ? ` · ${t.reason}` : ''}
              </span>
              <strong>{formatInr(t.amount)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cell-muted">No deposit recorded yet.</p>
      )}
      <div className="inline-form-grid">
        <SelectField label="New entry" value={type} onChange={setType} options={TYPES} />
        <TextField
          label="Amount (₹)"
          type="number"
          min={1}
          max={type === 'deposit' ? undefined : held}
          value={amount}
          onChange={setAmount}
          required
        />
        <TextField label="Note" value={reason} onChange={setReason} maxLength={200} required />
      </div>
    </FormCard>
  );
}
