'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Building2, IndianRupee, Wrench } from 'lucide-react';
import { PlatformStatsCard } from '@/components/sections/platform/PlatformStatsCard';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { SelectField, TextField, toOptions } from '@/components/ui/Field';
import { GlassCard } from '@/components/ui/GlassCard';
import { attentionItems, moneyByMonth, monthFigures, pickProperties } from '@/domain/overview';
import type { Section } from '@/domain/permissions';
import { currentMonth, formatDate, formatMonth, greeting } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';

const ALL = 'all';
const SHORT_ACTIVITY = 6;

const QUICK_ACTIONS: { label: string; section: Section }[] = [
  { label: 'Add tenant', section: 'tenants' },
  { label: 'Record payment', section: 'billing' },
  { label: 'Add expense', section: 'expenses' },
  { label: 'Post a notice', section: 'notices' },
];

/** The first page: this month's figures, what needs attention and recent activity. */
export function OverviewSection({ user, can, all, onNavigate }: SectionProps): React.JSX.Element {
  const [propertyId, setPropertyId] = useState(ALL);
  const [month, setMonth] = useState(currentMonth());
  const [showAllActivity, setShowAllActivity] = useState(false);

  const data = useMemo(() => {
    const chosen = all.properties.filter(p =>
      propertyId === ALL ? p.status === 'active' : p.id === propertyId,
    );
    return pickProperties(all, new Set(chosen.map(p => p.id)));
  }, [all, propertyId]);

  const figures = monthFigures(data, month);
  const chart = moneyByMonth(data, month);
  const chartMax = Math.max(1, ...chart.flatMap(m => [m.collected, m.spent]));
  const attention = attentionItems(data);
  const activities = showAllActivity ? data.activities : data.activities.slice(0, SHORT_ACTIVITY);
  const isPlatform = user.role === 'super_admin';

  const highlights = [
    { label: 'Empty beds', value: figures.emptyBeds, icon: Building2, section: 'inventory' },
    {
      label: 'Pending rent',
      value: formatInr(figures.pendingRent),
      icon: IndianRupee,
      section: 'billing',
    },
    {
      label: 'Collected',
      value: formatInr(figures.collected),
      icon: IndianRupee,
      section: 'billing',
    },
    {
      label: 'Open complaints',
      value: figures.openComplaints,
      icon: Wrench,
      section: 'complaints',
    },
  ] as const;

  const keyNumbers = [
    { label: 'Properties', value: data.properties.length },
    { label: 'Buildings', value: data.buildings.length },
    { label: 'Rooms', value: data.rooms.length },
    { label: 'Total beds', value: figures.totalBeds },
    { label: 'Occupied beds', value: figures.occupiedBeds },
    { label: 'Occupancy', value: `${figures.occupancy}%` },
    { label: 'Active tenants', value: figures.activeTenants },
    { label: 'Expenses', value: formatInr(figures.spent) },
    { label: 'Profit', value: formatInr(figures.profit), isNegative: figures.profit < 0 },
  ];

  return (
    <>
      <div className="overview-header">
        <div>
          <p className="section-eyebrow">{isPlatform ? 'Platform overview' : 'PG overview'}</p>
          <h1 className="overview-greeting">
            {greeting()}, {user.fullName.split(' ')[0]}
          </h1>
          <p className="cell-muted">
            {isPlatform
              ? 'How every PG on Apna PG is doing.'
              : 'A summary of your properties and daily work.'}
          </p>
        </div>
        <div className="overview-filters">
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
      </div>

      {isPlatform ? <PlatformStatsCard /> : null}
      {can.canManagePg ? (
        <GlassCard className="overview-section-card">
          <div className="quick-actions">
            {QUICK_ACTIONS.map(action => (
              <ActionButton
                key={action.label}
                variant="primary"
                onAction={() => onNavigate(action.section)}>
                {action.label}
              </ActionButton>
            ))}
          </div>
        </GlassCard>
      ) : null}

      <div className="overview-primary-grid">
        {highlights.map(({ label, value, icon: Icon, section }) => (
          <button
            key={label}
            type="button"
            className="overview-kpi-card"
            onClick={() => onNavigate(section)}>
            <span className="overview-kpi-icon">
              <Icon size={18} />
            </span>
            <span className="overview-kpi-label">{label}</span>
            <strong className="overview-kpi-value">{value}</strong>
            <span className="overview-kpi-link">
              View <ArrowRight size={14} />
            </span>
          </button>
        ))}
      </div>

      <GlassCard className="overview-section-card">
        <h2 className="section-title">Needs attention</h2>
        {attention.length === 0 ? <p className="cell-muted">Nothing right now.</p> : null}
        <div className="overview-attention-list">
          {attention.map(item => (
            <div className="overview-attention-row" key={item.id}>
              <span className="overview-attention-icon">
                <AlertCircle size={16} />
              </span>
              <div>
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
              </div>
              <ActionButton onAction={() => onNavigate(item.section)}>{item.action}</ActionButton>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="overview-section-card">
        <h2 className="section-title">Key numbers</h2>
        <div className="overview-secondary-grid">
          {keyNumbers.map(item => (
            <div key={item.label}>
              <span>{item.label}</span>
              <strong className={item.isNegative ? 'text-negative' : undefined}>
                {item.value}
              </strong>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Collection and expenses</h2>
          <div className="overview-chart-legend">
            <span>
              <i className="collection-dot" />
              Collection
            </span>
            <span>
              <i className="expense-dot" />
              Expenses
            </span>
          </div>
        </div>
        <ul className="overview-chart">
          {chart.map(item => (
            <li
              className="overview-chart-column"
              key={item.month}
              aria-label={`${formatMonth(item.month)}: collected ${formatInr(item.collected)}, spent ${formatInr(item.spent)}`}>
              <div className="overview-chart-bars">
                <span
                  className="overview-chart-bar collection"
                  style={{ height: `${(item.collected / chartMax) * 100}%` }}
                  title={formatInr(item.collected)}
                />
                <span
                  className="overview-chart-bar expense"
                  style={{ height: `${(item.spent / chartMax) * 100}%` }}
                  title={formatInr(item.spent)}
                />
              </div>
              <span>{formatMonth(item.month)}</span>
            </li>
          ))}
        </ul>
      </GlassCard>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Recent activity</h2>
          {data.activities.length > SHORT_ACTIVITY ? (
            <ActionButton onAction={() => setShowAllActivity(!showAllActivity)}>
              {showAllActivity ? 'Show less' : 'View all'}
            </ActionButton>
          ) : null}
        </div>
        {activities.length === 0 ? <p className="cell-muted">No activity yet.</p> : null}
        <div className="overview-activity-list">
          {activities.map(activity => (
            <div className="overview-activity-row" key={activity.id}>
              <span className="overview-activity-dot" />
              <div>
                <strong>{activity.title}</strong>
                <span>{activity.details}</span>
              </div>
              <time>{formatDate(activity.occurredAt)}</time>
            </div>
          ))}
        </div>
      </GlassCard>
    </>
  );
}
