import type { Dataset } from '@/types/console';

/** Keeps the rows that contain the search text. Rooms and beds are not searched. */
export function filterDataset(dataset: Dataset, search: string): Dataset {
  const query = search.trim().toLowerCase();
  if (!query) return dataset;
  const matches = (...fields: (string | null)[]) =>
    fields.some(field => field?.toLowerCase().includes(query));

  return {
    ...dataset,
    properties: dataset.properties.filter(p => matches(p.name, p.city, p.ownerName, p.status)),
    owners: dataset.owners.filter(o => matches(o.name, o.phone, o.email, o.plan)),
    tenants: dataset.tenants.filter(t =>
      matches(t.name, t.phone, t.propertyName, t.roomBed, t.kycStatus),
    ),
    invoices: dataset.invoices.filter(i =>
      matches(i.tenantName, i.propertyName, i.billingMonth, i.status),
    ),
    expenses: dataset.expenses.filter(e =>
      matches(
        e.category,
        e.description,
        e.expenseDate,
        dataset.properties.find(p => p.id === e.propertyId)?.name ?? null,
      ),
    ),
    complaints: dataset.complaints.filter(c =>
      matches(c.title, c.propertyName, c.tenantName, c.category, c.status),
    ),
    whatsAppLogs: dataset.whatsAppLogs.filter(m =>
      matches(m.templateName, m.recipientPhone, m.propertyName),
    ),
  };
}
