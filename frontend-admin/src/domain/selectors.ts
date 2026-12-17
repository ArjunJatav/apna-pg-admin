import { matchesSearch } from '@/lib/formatters';
import type { AdminDataset, AdminMetrics } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

const EMPTY_METRICS: AdminMetrics = {
  activePropertiesCount: 0,
  totalBuildings: 0,
  totalRooms: 0,
  ownersCount: 0,
  totalBeds: 0,
  occupiedBeds: 0,
  availableBeds: 0,
  occupancyPct: 0,
  activeTenantsCount: 0,
  mrr: 0,
  monthlyRentCollected: 0,
  pendingDue: 0,
  totalExpenses: 0,
  monthlyProfit: 0,
  upcomingCheckIns: 0,
  upcomingCheckOuts: 0,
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
    property =>
      dataset.source === 'supabase'
        ? property.ownerId === user.id
        : property.ownerName.trim().toLowerCase() === ownerNameNormalized,
  );
  const ownedPropertyIds = new Set(ownedProperties.map(property => property.id));
  const ownedPropertyNames = new Set(ownedProperties.map(property => property.name));
  const ownedBuildingIds = new Set(
    dataset.buildings
      .filter(building => ownedPropertyIds.has(building.propertyId))
      .map(building => building.id),
  );
  const ownedFloorIds = new Set(
    dataset.floors
      .filter(floor => ownedBuildingIds.has(floor.buildingId))
      .map(floor => floor.id),
  );
  const ownedRoomIds = new Set(
    dataset.rooms.filter(room => ownedFloorIds.has(room.floorId)).map(room => room.id),
  );
  const ownedInvoiceIds = new Set(
    dataset.invoices.filter(invoice => ownedPropertyIds.has(invoice.propertyId)).map(invoice => invoice.id),
  );

  return {
    source: dataset.source,
    properties: ownedProperties,
    buildings: dataset.buildings.filter(building => ownedPropertyIds.has(building.propertyId)),
    floors: dataset.floors.filter(floor => ownedBuildingIds.has(floor.buildingId)),
    rooms: dataset.rooms.filter(room => ownedFloorIds.has(room.floorId)),
    beds: dataset.beds.filter(bed => ownedRoomIds.has(bed.roomId)),
    owners: dataset.owners.filter(
      owner =>
        dataset.source === 'supabase'
          ? owner.id === user.id
          : owner.name.trim().toLowerCase() === ownerNameNormalized,
    ),
    tenants: dataset.tenants.filter(tenant =>
      dataset.source === 'supabase'
        ? ownedPropertyIds.has(tenant.propertyId)
        : ownedPropertyNames.has(tenant.propertyName),
    ),
    invoices: dataset.invoices.filter(invoice => ownedPropertyIds.has(invoice.propertyId)),
    payments: dataset.payments.filter(payment => ownedInvoiceIds.has(payment.invoiceId)),
    expenses: dataset.expenses.filter(expense => ownedPropertyIds.has(expense.propertyId)),
    complaints: dataset.complaints.filter(complaint => ownedPropertyIds.has(complaint.propertyId)),
    whatsAppLogs: dataset.whatsAppLogs.filter(log => ownedPropertyIds.has(log.propertyId)),
    activities: dataset.activities.filter(activity => ownedPropertyIds.has(activity.propertyId)),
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
  const activePropertyIds = new Set(activeProperties.map(property => property.id));
  const activeBuildingIds = new Set(
    dataset.buildings
      .filter(building => activePropertyIds.has(building.propertyId))
      .map(building => building.id),
  );
  const activeFloorIds = new Set(
    dataset.floors.filter(floor => activeBuildingIds.has(floor.buildingId)).map(floor => floor.id),
  );
  const activeRoomIds = new Set(
    dataset.rooms.filter(room => activeFloorIds.has(room.floorId)).map(room => room.id),
  );
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyRentCollected = dataset.payments
    .filter(payment => payment.receivedAt.slice(0, 7) === currentMonth)
    .reduce((sum, payment) => sum + payment.amount, 0);
  const totalExpenses = dataset.expenses
    .filter(
      expense => expense.status === 'active' && expense.expenseDate.startsWith(currentMonth),
    )
    .reduce((sum, expense) => sum + expense.amount, 0);
  const reservedBeds = dataset.tenants.filter(
    tenant => tenant.status === 'upcoming' && activePropertyIds.has(tenant.propertyId),
  ).length;
  const maintenanceBeds = dataset.beds.filter(
    bed => activeRoomIds.has(bed.roomId) && bed.status === 'maintenance',
  ).length;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = new Date(today);
  upcoming.setDate(upcoming.getDate() + 7);
  const openComplaintsCount = dataset.complaints.filter(c => c.status !== 'resolved').length;

  return {
    activePropertiesCount: activeProperties.length,
    totalBuildings: activeBuildingIds.size,
    totalRooms: dataset.rooms.filter(room => activeFloorIds.has(room.floorId)).length,
    ownersCount: dataset.owners.length,
    totalBeds,
    occupiedBeds,
    availableBeds: Math.max(0, totalBeds - occupiedBeds - reservedBeds - maintenanceBeds),
    occupancyPct,
    activeTenantsCount: dataset.tenants.filter(
      tenant => tenant.status === 'active' && activePropertyIds.has(tenant.propertyId),
    ).length,
    mrr,
    monthlyRentCollected,
    pendingDue,
    totalExpenses,
    monthlyProfit: monthlyRentCollected - totalExpenses,
    upcomingCheckIns: dataset.tenants.filter(tenant => {
      if (tenant.status !== 'upcoming' || !activePropertyIds.has(tenant.propertyId)) {
        return false;
      }
      return new Date(`${tenant.checkInDate}T00:00:00`) >= today;
    }).length,
    upcomingCheckOuts: dataset.tenants.filter(tenant => {
      if (tenant.status !== 'active' || !tenant.checkOutDate) {
        return false;
      }
      const checkout = new Date(`${tenant.checkOutDate}T00:00:00`);
      return checkout >= today && checkout <= upcoming;
    }).length,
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
    buildings: dataset.buildings,
    floors: dataset.floors,
    rooms: dataset.rooms,
    beds: dataset.beds,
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
    payments: dataset.payments,
    expenses: dataset.expenses.filter(expense => {
      const property = dataset.properties.find(item => item.id === expense.propertyId);
      return matchesSearch(query, [
        expense.category,
        expense.description,
        expense.expenseDate,
        property?.name ?? '',
        expense.status,
      ]);
    }),
    activities: dataset.activities,
    complaints: dataset.complaints.filter(c =>
      matchesSearch(query, [c.title, c.propertyName, c.tenantName, c.category, c.status]),
    ),
    whatsAppLogs: dataset.whatsAppLogs.filter(log =>
      matchesSearch(query, [log.templateName, log.recipientPhone, log.propertyName, log.status]),
    ),
  };
}
