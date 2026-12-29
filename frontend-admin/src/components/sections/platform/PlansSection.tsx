'use client';

import React, { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { ExtendForm, PlanForm, RefundForm } from '@/components/sections/platform/PlanForms';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import {
  fetchPayments,
  fetchPlans,
  fetchSubscriptions,
  setSubscriptionStatus,
} from '@/services/platformService';
import type { OwnerSubscription, SaasPlan, SubscriptionPayment } from '@/types/platform';

const TABS = [
  { value: 'subscriptions', label: 'Subscriptions' },
  { value: 'plans', label: 'Plans' },
  { value: 'payments', label: 'Payments' },
] as const;

type OpenForm =
  | { kind: 'plan'; plan: SaasPlan | null }
  | { kind: 'extend'; subscription: OwnerSubscription }
  | { kind: 'refund'; payment: SubscriptionPayment };

/** Apna PG's plans, which owner has which, and what they paid. */
export function PlansSection(): React.JSX.Element {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('subscriptions');
  const [form, setForm] = useState<OpenForm | null>(null);
  const load = useCallback(async () => {
    const [plans, subscriptions, payments] = await Promise.all([
      fetchPlans(),
      fetchSubscriptions(),
      fetchPayments(),
    ]);
    return { plans, subscriptions, payments };
  }, []);
  const resource = useResource(load);
  const close = () => setForm(null);

  const subscriptionColumns: TableColumn<OwnerSubscription>[] = [
    {
      header: 'Owner',
      render: s => (
        <>
          <div className="cell-strong">{s.owner.name}</div>
          <div className="cell-muted">{s.owner.phone}</div>
        </>
      ),
    },
    { header: 'Plan', render: s => s.plan.name },
    { header: 'Until', render: s => formatDate(s.currentPeriodEnd) },
    { header: 'Status', render: s => <StatusChip status={s.status} /> },
    {
      header: 'Actions',
      render: s => (
        <div className="table-actions">
          <ActionButton
            variant="primary"
            onAction={() => setForm({ kind: 'extend', subscription: s })}>
            Change plan
          </ActionButton>
          <ActionButton
            confirm={
              s.status === 'active'
                ? `Mark ${s.owner.name} as past due? They drop to the free bed limit.`
                : undefined
            }
            success="Subscription updated."
            onAction={async () => {
              await setSubscriptionStatus(s.ownerId, s.status === 'active' ? 'past_due' : 'active');
              await resource.reload();
            }}>
            {s.status === 'active' ? 'Mark past due' : 'Mark active'}
          </ActionButton>
        </div>
      ),
    },
  ];

  const planColumns: TableColumn<SaasPlan>[] = [
    {
      header: 'Plan',
      render: p => (
        <>
          <div className="cell-strong">{p.name}</div>
          <div className="cell-muted">{p.features.join(', ')}</div>
        </>
      ),
    },
    { header: 'Price', render: p => `${formatInr(p.monthlyPrice)} / month` },
    { header: 'Beds', render: p => p.bedLimit ?? 'Unlimited' },
    { header: 'Owners', render: p => p._count.subscriptions },
    {
      header: 'Status',
      render: p => (
        <StatusChip
          status={p.isActive ? 'active' : 'hidden'}
          label={p.isActive ? 'On sale' : 'Hidden'}
        />
      ),
    },
    {
      header: 'Actions',
      render: p => (
        <ActionButton onAction={() => setForm({ kind: 'plan', plan: p })}>Edit</ActionButton>
      ),
    },
  ];

  const paymentColumns: TableColumn<SubscriptionPayment>[] = [
    { header: 'Date', render: p => formatDate(p.paidAt ?? p.createdAt) },
    { header: 'Owner', cellClassName: 'cell-strong', render: p => p.owner.name },
    { header: 'Plan', render: p => p.plan.name },
    { header: 'Amount', render: p => formatInr(p.amount) },
    {
      header: 'Status',
      render: p => (
        <>
          <StatusChip status={p.status} />
          <div className="cell-muted">{p.refundNote}</div>
        </>
      ),
    },
    {
      header: 'Actions',
      render: p =>
        p.status === 'paid' ? (
          <ActionButton onAction={() => setForm({ kind: 'refund', payment: p })}>
            Mark refunded
          </ActionButton>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <>
      <FilterBar
        label="View"
        value={tab}
        options={TABS}
        onChange={next => {
          setTab(next);
          close();
        }}
      />
      <ResourceView resource={resource}>
        {({ plans, subscriptions, payments }) => (
          <>
            {form?.kind === 'plan' ? (
              <PlanForm
                key={form.plan?.id ?? 'new'}
                plan={form.plan}
                onSaved={resource.reload}
                onClose={close}
              />
            ) : null}
            {form?.kind === 'extend' ? (
              <ExtendForm
                key={form.subscription.id}
                subscription={form.subscription}
                plans={plans}
                onSaved={resource.reload}
                onClose={close}
              />
            ) : null}
            {form?.kind === 'refund' ? (
              <RefundForm
                key={form.payment.id}
                payment={form.payment}
                onSaved={resource.reload}
                onClose={close}
              />
            ) : null}
            {tab === 'subscriptions' ? (
              <DataTable title="Subscriptions" rows={subscriptions} columns={subscriptionColumns} />
            ) : null}
            {tab === 'plans' ? (
              <DataTable
                title="Plans"
                rows={plans}
                columns={planColumns}
                headerAction={
                  <ActionButton
                    variant="primary"
                    onAction={() => setForm({ kind: 'plan', plan: null })}>
                    <Plus size={13} /> Add plan
                  </ActionButton>
                }
              />
            ) : null}
            {tab === 'payments' ? (
              <DataTable
                title="Payments from owners"
                rows={payments}
                columns={paymentColumns}
                emptyMessage="No payments yet."
              />
            ) : null}
          </>
        )}
      </ResourceView>
    </>
  );
}
