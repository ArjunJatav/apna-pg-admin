'use client';

import React, { useCallback } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Figures } from '@/components/ui/Figures';
import { GlassCard } from '@/components/ui/GlassCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useToast } from '@/components/ui/Toast';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import { payWithRazorpay } from '@/lib/razorpay';
import {
  createSubscriptionOrder,
  fetchSubscription,
  fetchSubscriptionPlans,
  verifySubscriptionPayment,
} from '@/services/ownerService';
import type { Subscription } from '@/types/owner';

const PAYMENT_COLUMNS: TableColumn<Subscription['payments'][number]>[] = [
  { header: 'Date', render: p => formatDate(p.paidAt) },
  { header: 'Plan', render: p => p.planName },
  { header: 'Amount', cellClassName: 'cell-strong', render: p => formatInr(p.amount) },
  { header: 'Status', render: p => <StatusChip status={p.status} /> },
];

/** The owner's Apna PG plan: what it allows, other plans, and past payments. */
export function SubscriptionSection({ user }: SectionProps): React.JSX.Element {
  const { showSuccess } = useToast();
  const load = useCallback(async () => {
    const [subscription, plans] = await Promise.all([
      fetchSubscription(),
      fetchSubscriptionPlans(),
    ]);
    return { subscription, plans };
  }, []);
  const resource = useResource(load);

  async function buy(planCode: string) {
    const payment = await payWithRazorpay(await createSubscriptionOrder(planCode));
    if (!payment) return;
    await verifySubscriptionPayment(payment);
    await resource.reload();
    showSuccess('Payment received. Your plan is active.');
  }

  return (
    <ResourceView resource={resource}>
      {({ subscription, plans }) => (
        <>
          <Figures
            items={[
              { label: 'Your plan', value: subscription.planName },
              {
                label: 'Beds used',
                value: `${subscription.bedsUsed} of ${subscription.bedLimit ?? 'unlimited'}`,
              },
              {
                label: 'Active until',
                value: subscription.currentPeriodEnd
                  ? formatDate(subscription.currentPeriodEnd)
                  : 'No end date',
              },
              { label: 'Status', value: <StatusChip status={subscription.status} /> },
            ]}
          />
          <div className="property-card-grid">
            {plans.map(plan => (
              <GlassCard key={plan.code} className="inline-form-card">
                <div>
                  <h3 className="report-title">{plan.name}</h3>
                  <p className="stat-value">
                    {plan.monthlyPrice ? `${formatInr(plan.monthlyPrice)} / month` : 'Free'}
                  </p>
                </div>
                <ul className="feature-list">
                  {plan.features.map(feature => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                {plan.monthlyPrice > 0 && subscription.canPayOnline && !user.isReadOnly ? (
                  <div>
                    <ActionButton variant="primary" onAction={() => buy(plan.code)}>
                      {plan.code === subscription.planCode ? 'Pay for 1 more month' : 'Choose plan'}
                    </ActionButton>
                  </div>
                ) : null}
              </GlassCard>
            ))}
          </div>
          {subscription.canPayOnline ? null : (
            <p className="cell-muted">
              Online payment is not switched on yet. To change your plan, write to us in Support.
            </p>
          )}
          <DataTable
            title="Plan payments"
            rows={subscription.payments}
            columns={PAYMENT_COLUMNS}
            emptyMessage="No payments yet."
          />
        </>
      )}
    </ResourceView>
  );
}
