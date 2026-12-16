import { matchesSearch } from '@/lib/formatters';
import type { AdminDataset, AdminMetrics } from '@/types/admin';

const EMPTY_METRICS: AdminMetrics = {
  activePropertiesCount: 0,
  ownersCount: 0,
  totalBeds: 0,
  occupiedBeds: 0,
  occupancyPct: 0,
  mrr: 0,
  pendingDue: 0,
  openComplaintsCount: 0,
};

/** Computes platform-wide KPI metrics from the current admin dataset. */
export function selectAdminMetrics(dataset: AdminDataset | null): AdminMetrics {
  if (!dataset) {
    return EMPTY_METRICS;
  }

  const activeProperties = dataset.properties.filter(p => p.status === 'active');
  const totalBeds = activeProperties.reduce((sum, p) => sum + p.totalBeds, 0);
  const occupiedBeds = activeProperties.reduce((sum, p) => sum + p.occupiedBeds, 0);
  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const mrr = activeProperties.reduce((sum, p) => sum + p.monthlyRevenue, 0);
  const pendingDue = dataset.invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
  const openComplaintsCount = dataset.complaints.filter(c => c.status !== 'resolved').length;

  return {
    activePropertiesCount: activeProperties.length,
    ownersCount: dataset.owners.length,
    totalBeds,
    occupiedBeds,
    occupancyPct,
    mrr,
    pendingDue,
    openComplaintsCount,
  };
}

/** Returns a view of the dataset filtered by a normalized lowercase search query. */
export function selectFilteredDataset(
  dataset: AdminDataset | null,
  rawQuery: string,
): AdminDataset | null {
  if (!dataset) {
    return null;
  }

  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return dataset;
  }

  return {
    source: dataset.source,
    properties: dataset.properties.filter(p =>
      matchesSearch(query, [p.name, p.city, p.ownerName, p.status]),
    ),
    owners: dataset.owners.filter(o =>
      matchesSearch(query, [o.name, o.phone, o.plan, o.subscriptionStatus]),
    ),
    tenants: dataset.tenants.filter(t =>
      matchesSearch(query, [t.name, t.phone, t.propertyName, t.roomBed, t.kycStatus]),
    ),
    invoices: dataset.invoices.filter(inv =>
      matchesSearch(query, [inv.tenantName, inv.propertyName, inv.billingMonth, inv.status]),
    ),
    complaints: dataset.complaints.filter(c =>
      matchesSearch(query, [c.title, c.propertyName, c.tenantName, c.category, c.status]),
    ),
    whatsAppLogs: dataset.whatsAppLogs.filter(log =>
      matchesSearch(query, [log.templateName, log.recipientPhone, log.propertyName, log.status]),
    ),
  };
}
