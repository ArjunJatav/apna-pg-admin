import type { StatusTone } from '@/types/console';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatInr = (amount: number): string => INR_FORMATTER.format(amount);

/** `in_progress` becomes `In progress`. */
export function toLabel(value: string): string {
  const words = value.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const GOOD = new Set(['active', 'verified', 'paid', 'resolved', 'closed', 'trialing', 'published']);
const BAD = new Set([
  'overdue',
  'rejected',
  'open',
  'past_due',
  'cancelled',
  'suspended',
  'voided',
]);

/** Green, amber or red for any status the API returns. */
export function statusTone(status: string): StatusTone {
  if (GOOD.has(status)) return 'paid';
  return BAD.has(status) ? 'overdue' : 'dueSoon';
}

/** Splits "Wi-Fi, CCTV" into a clean list. */
export function toList(text: string): string[] {
  return text
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}
