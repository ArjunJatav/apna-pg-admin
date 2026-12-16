import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { StatusTone } from '@/types/admin';

const STATUS_ICON_BY_TONE: Record<StatusTone, React.ComponentType<{ size?: number }>> = {
  paid: CheckCircle2,
  dueSoon: Clock,
  overdue: AlertCircle,
};

interface StatusChipProps {
  status: StatusTone;
  label: string;
}

/** Semantic pill badge communicating operational or billing status. */
export function StatusChip({ status, label }: StatusChipProps): React.JSX.Element {
  const Icon = STATUS_ICON_BY_TONE[status];

  return (
    <span className={`status-chip status-${status}`}>
      <Icon size={14} />
      <span>{label}</span>
    </span>
  );
}
