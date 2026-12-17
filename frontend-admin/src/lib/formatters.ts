import type {
  ComplaintStatus,
  InvoiceStatus,
  KycStatus,
  PropertyStatus,
  StatusTone,
  SubscriptionStatus,
  WhatsAppDeliveryStatus,
} from '@/types/admin';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Formats a numeric amount in Indian Rupees with zero decimal places. */
export function formatInr(amount: number): string {
  return INR_FORMATTER.format(amount);
}

/** Case-insensitive substring matcher across one or more record fields. */
export function matchesSearch(query: string, fields: Array<string | number>): boolean {
  if (!query) {
    return true;
  }
  return fields.some(field => String(field).toLowerCase().includes(query));
}

export interface StatusPresentation {
  tone: StatusTone;
  label: string;
}

export function getPropertyStatusMeta(status: PropertyStatus): StatusPresentation {
  return status === 'active'
    ? { tone: 'paid', label: 'Active' }
    : { tone: 'dueSoon', label: 'Archived' };
}

export function getSubscriptionStatusMeta(status: SubscriptionStatus): StatusPresentation {
  return status === 'active'
    ? { tone: 'paid', label: 'Active' }
    : { tone: 'overdue', label: 'Past Due' };
}

export function getKycStatusMeta(status: KycStatus): StatusPresentation {
  const toneByStatus: Record<KycStatus, StatusTone> = {
    verified: 'paid',
    pending: 'dueSoon',
    rejected: 'overdue',
  };
  return { tone: toneByStatus[status], label: status.toUpperCase() };
}

export function getInvoiceStatusMeta(status: InvoiceStatus): StatusPresentation {
  const toneByStatus: Record<InvoiceStatus, StatusTone> = {
    due: 'dueSoon',
    paid: 'paid',
    partial: 'dueSoon',
    overdue: 'overdue',
  };
  return { tone: toneByStatus[status], label: status.toUpperCase() };
}

export function getComplaintStatusMeta(status: ComplaintStatus): StatusPresentation {
  const toneByStatus: Record<ComplaintStatus, StatusTone> = {
    resolved: 'paid',
    in_progress: 'dueSoon',
    open: 'overdue',
  };
  return {
    tone: toneByStatus[status],
    label: status.replace('_', ' ').toUpperCase(),
  };
}

export function getWhatsAppStatusMeta(status: WhatsAppDeliveryStatus): StatusPresentation {
  const toneByStatus: Record<WhatsAppDeliveryStatus, StatusTone> = {
    delivered: 'paid',
    sent: 'dueSoon',
    failed: 'overdue',
  };
  return { tone: toneByStatus[status], label: status.toUpperCase() };
}
