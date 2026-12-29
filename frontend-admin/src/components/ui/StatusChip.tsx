import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { statusTone, toLabel } from '@/lib/formatters';

const ICON_BY_TONE = { paid: CheckCircle2, dueSoon: Clock, overdue: AlertCircle };

interface StatusChipProps {
  /** Any status from the API, like `past_due`. */
  status: string;
  /** Used instead of the status itself. */
  label?: string;
}

/** A coloured badge for a status. */
export function StatusChip({ status, label }: StatusChipProps): React.JSX.Element {
  const tone = statusTone(status);
  const Icon = ICON_BY_TONE[tone];
  return (
    <span className={`status-chip status-${tone}`}>
      <Icon size={14} />
      <span>{label ?? toLabel(status)}</span>
    </span>
  );
}
