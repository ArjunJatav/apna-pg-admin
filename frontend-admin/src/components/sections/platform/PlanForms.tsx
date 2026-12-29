'use client';

import React, { useState } from 'react';
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
  toOptions,
} from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { formatInr } from '@/lib/formatters';
import {
  createPlan,
  extendSubscription,
  recordRefund,
  updatePlan,
} from '@/services/platformService';
import type { OwnerSubscription, SaasPlan, SubscriptionPayment } from '@/types/platform';

interface FormProps {
  onSaved: () => Promise<void>;
  onClose: () => void;
}

interface PlanFormProps extends FormProps {
  /** Null adds a new plan. */
  plan: SaasPlan | null;
}

export function PlanForm({ plan, onSaved, onClose }: PlanFormProps): React.JSX.Element {
  const [code, setCode] = useState(plan?.code ?? '');
  const [name, setName] = useState(plan?.name ?? '');
  const [monthlyPrice, setMonthlyPrice] = useState(String(plan?.monthlyPrice ?? ''));
  const [bedLimit, setBedLimit] = useState(String(plan?.bedLimit ?? ''));
  const [features, setFeatures] = useState(plan?.features.join('\n') ?? '');
  const [isActive, setIsActive] = useState(plan?.isActive ?? true);

  async function submit() {
    const input = {
      code,
      name,
      monthlyPrice: Number(monthlyPrice),
      bedLimit: bedLimit ? Number(bedLimit) : null,
      features: features
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean),
      isActive,
    };
    await (plan ? updatePlan(plan.id, input) : createPlan(input));
    await onSaved();
  }

  return (
    <FormCard
      title={plan ? `Edit the ${plan.name} plan` : 'Add a plan'}
      submitLabel={plan ? 'Save changes' : 'Add plan'}
      success="Plan saved."
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField label="Name" value={name} onChange={setName} minLength={2} required />
        <TextField
          label="Code"
          hint="Small letters, used by the app"
          value={code}
          onChange={setCode}
          pattern="[a-z][a-z0-9_\-]{1,29}"
          readOnly={plan !== null}
          required
        />
        <TextField
          label="Price per month (₹)"
          type="number"
          min={0}
          value={monthlyPrice}
          onChange={setMonthlyPrice}
          required
        />
        <TextField
          label="Bed limit"
          hint="Leave empty for unlimited"
          type="number"
          min={1}
          value={bedLimit}
          onChange={setBedLimit}
        />
      </div>
      <TextAreaField label="Features, one on each line" value={features} onChange={setFeatures} />
      <CheckboxField label="Owners can buy this plan" checked={isActive} onChange={setIsActive} />
    </FormCard>
  );
}

interface ExtendFormProps extends FormProps {
  subscription: OwnerSubscription;
  plans: SaasPlan[];
}

/** Gives an owner a plan by hand, for example after a bank transfer. */
export function ExtendForm({
  subscription,
  plans,
  onSaved,
  onClose,
}: ExtendFormProps): React.JSX.Element {
  const [planId, setPlanId] = useState(subscription.planId);
  const [months, setMonths] = useState('1');
  return (
    <FormCard
      title={`Plan of ${subscription.owner.name}`}
      submitLabel="Give plan"
      success="Plan updated. The owner has been told."
      onSubmit={async () => {
        await extendSubscription(subscription.ownerId, { planId, months: Number(months) });
        await onSaved();
      }}
      onClose={onClose}>
      <p className="cell-muted">
        For owners who paid outside the app. The same plan is extended; a new plan starts today.
      </p>
      <div className="inline-form-grid">
        <SelectField label="Plan" value={planId} onChange={setPlanId} options={toOptions(plans)} />
        <TextField
          label="Months"
          type="number"
          min={1}
          max={36}
          value={months}
          onChange={setMonths}
          required
        />
      </div>
    </FormCard>
  );
}

interface RefundFormProps extends FormProps {
  payment: SubscriptionPayment;
}

export function RefundForm({ payment, onSaved, onClose }: RefundFormProps): React.JSX.Element {
  const [note, setNote] = useState('');
  return (
    <FormCard
      title={`Refund ${formatInr(payment.amount)} to ${payment.owner.name}`}
      submitLabel="Mark as refunded"
      success="Refund recorded."
      onSubmit={async () => {
        await recordRefund(payment.id, note);
        await onSaved();
      }}
      onClose={onClose}>
      <p className="cell-muted">
        This only records the refund. Send the money from the Razorpay dashboard first.
      </p>
      <TextField
        label="Reason and Razorpay refund ID"
        value={note}
        onChange={setNote}
        minLength={3}
        required
      />
    </FormCard>
  );
}
