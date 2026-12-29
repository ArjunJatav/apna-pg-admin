'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { TextField } from '@/components/ui/Field';
import { GlassCard } from '@/components/ui/GlassCard';
import { currentMonth, today } from '@/lib/dates';
import * as owner from '@/services/ownerService';
import * as platform from '@/services/platformService';

const PG_REPORTS = [
  { type: 'tenants', title: 'Tenants', detail: 'Every tenant, past and present' },
  {
    type: 'payments',
    title: 'Payments',
    detail: 'Rent received in these days, with receipt numbers',
  },
  { type: 'dues', title: 'Dues', detail: 'Every bill that is not fully paid' },
  { type: 'expenses', title: 'Expenses', detail: 'What was spent in these days' },
];

const PLATFORM_REPORTS = [
  { type: 'owners', title: 'Owners', detail: 'Every PG owner and their plan' },
  {
    type: 'subscriptions',
    title: 'Plan payments',
    detail: 'What owners paid Apna PG in these days',
  },
];

/** Files for Excel, for any range of days. */
export function ReportsSection({ user }: SectionProps): React.JSX.Element {
  const [from, setFrom] = useState(`${currentMonth()}-01`);
  const [to, setTo] = useState(today());
  const isPlatform = user.role === 'super_admin';
  const reports = isPlatform ? [...PLATFORM_REPORTS, ...PG_REPORTS] : PG_REPORTS;
  const { downloadReport } = isPlatform ? platform : owner;

  return (
    <>
      <GlassCard className="inline-form-card">
        <h2 className="section-title">Reports</h2>
        <div className="inline-form-grid">
          <TextField label="From" type="date" max={to} value={from} onChange={setFrom} />
          <TextField label="To" type="date" min={from} value={to} onChange={setTo} />
        </div>
      </GlassCard>
      <div className="property-card-grid">
        {reports.map(report => (
          <GlassCard key={report.type} className="inline-form-card">
            <div>
              <h3 className="report-title">{report.title}</h3>
              <p className="cell-muted">{report.detail}</p>
            </div>
            <div>
              <ActionButton
                variant="primary"
                disabled={!from || !to}
                success="Report downloaded."
                onAction={() => downloadReport(report.type, from, to)}>
                <Download size={13} /> Download CSV
              </ActionButton>
            </div>
          </GlassCard>
        ))}
      </div>
    </>
  );
}
