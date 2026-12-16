import { matchesSearch } from '@/lib/formatters';
import type { AdminDataset, AdminMetrics } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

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

/** Restricts dataset visibility to the signed-in user's role and owned properties. */
export function selectScopedDataset(
  dataset: AdminDataset | null,
  user: AdminUser | null,
): AdminDataset | null {
  if (!dataset || !user || user.role === 'super_admin') {
    return dataset;
  }

  const ownerNameNormalized = user.fullName.trim().toLowerCase();
  const ownedProperties = dataset.properties.filter(
    property => property.ownerName.trim().toLowerCase() === ownerNameNormalized,
  );
  const ownedPropertyNames = new Set(ownedProperties.map(p => p.name));

  return {
    source: dataset.source,
    properties: ownedProperties,
    owners: dataset.owners.filter(
      owner => owner.name.trim().toLowerCase() === ownerNameNormalized,
    ),
    tenants: dataset.tenants.filter(tenant => ownedPropertyNames.has(tenant.propertyName)),
    invoices: dataset.invoices.filter(invoice => ownedPropertyNames.has(invoice.propertyName)),
    complaints: dataset.complaints.filter(complaint =>
      ownedPropertyNames.has(complaint.propertyName),
    ),
    whatsAppLogs: dataset.whatsAppLogs.filter(log =>
      ownedPropertyNames.has(log.propertyName),
    ),
  };
}

/** Computes platform-wide or owner-scoped KPI metrics from a dataset. */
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
