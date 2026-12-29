import type { Section } from '@/domain/permissions';
import { addDays, formatDate, indiaDay, shiftMonth, today } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import type { Dataset } from '@/types/console';

const CHART_MONTHS = 6;
const OLD_COMPLAINT_DAYS = 2;
const ITEMS_PER_KIND = 3;

/** Keeps the records of the chosen properties. */
export function pickProperties(all: Dataset, propertyIds: ReadonlySet<string>): Dataset {
  const own = <T extends { propertyId: string }>(rows: T[]) =>
    rows.filter(row => propertyIds.has(row.propertyId));
  const buildings = own(all.buildings);
  const buildingIds = new Set(buildings.map(b => b.id));
  const floors = all.floors.filter(f => buildingIds.has(f.buildingId));
  const floorIds = new Set(floors.map(f => f.id));
  const rooms = all.rooms.filter(r => floorIds.has(r.floorId));
  const roomIds = new Set(rooms.map(r => r.id));
  return {
    ...all,
    properties: all.properties.filter(p => propertyIds.has(p.id)),
    buildings,
    floors,
    rooms,
    beds: all.beds.filter(b => roomIds.has(b.roomId)),
    tenants: own(all.tenants),
    invoices: own(all.invoices),
    payments: own(all.payments),
    expenses: own(all.expenses),
    complaints: own(all.complaints),
    activities: own(all.activities),
  };
}

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** Money received and spent in one month. */
function moneyIn(data: Dataset, month: string) {
  return {
    collected: sum(
      data.payments.filter(p => indiaDay(p.receivedAt).startsWith(month)).map(p => p.amount),
    ),
    spent: sum(
      data.expenses
        .filter(e => e.status === 'active' && e.expenseDate.startsWith(month))
        .map(e => e.amount),
    ),
  };
}

export function monthFigures(data: Dataset, month: string) {
  const totalBeds = data.beds.length;
  const occupiedBeds = data.beds.filter(b => b.status === 'occupied').length;
  const { collected, spent } = moneyIn(data, month);
  return {
    totalBeds,
    occupiedBeds,
    emptyBeds: data.beds.filter(b => b.status === 'available').length,
    occupancy: totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
    activeTenants: data.tenants.filter(t => t.status === 'active').length,
    pendingRent: sum(data.invoices.filter(i => i.billingMonth === month).map(i => i.balanceDue)),
    openComplaints: data.complaints.filter(c => c.status !== 'resolved').length,
    collected,
    spent,
    profit: collected - spent,
  };
}

/** The six months that end with `month`, for the chart. */
export function moneyByMonth(data: Dataset, month: string) {
  return Array.from({ length: CHART_MONTHS }, (_, index) => {
    const key = shiftMonth(month, index - CHART_MONTHS + 1);
    return { month: key, ...moneyIn(data, key) };
  });
}

export interface AttentionItem {
  id: string;
  label: string;
  detail: string;
  action: string;
  section: Section;
}

/** What should be looked at first: late rent, arrivals, departures, ID checks, complaints. */
export function attentionItems(data: Dataset): AttentionItem[] {
  const now = today();
  const nextWeek = addDays(now, 7);
  const isSoon = (day: string | null) => day !== null && day >= now && day <= nextWeek;

  const overdue = data.invoices.filter(i => i.status === 'overdue');
  const arrivals = data.tenants.filter(t => t.status === 'upcoming' && isSoon(t.checkInDate));
  const departures = data.tenants.filter(t => t.status === 'active' && isSoon(t.checkOutDate));
  const unverified = data.tenants.filter(t => t.status !== 'inactive' && t.kycStatus === 'pending');
  const oldComplaints = data.complaints.filter(
    c => c.status !== 'resolved' && indiaDay(c.createdAt) <= addDays(now, -OLD_COMPLAINT_DAYS),
  );

  return [
    ...overdue.slice(0, ITEMS_PER_KIND).map(i => ({
      id: i.id,
      label: 'Overdue rent',
      detail: `${i.tenantName} · ${i.propertyName}`,
      action: formatInr(i.balanceDue),
      section: 'billing' as const,
    })),
    ...arrivals.slice(0, ITEMS_PER_KIND).map(t => ({
      id: `in-${t.id}`,
      label: 'Joining this week',
      detail: `${t.name} · ${t.roomBed}`,
      action: formatDate(t.checkInDate),
      section: 'tenants' as const,
    })),
    ...departures.slice(0, ITEMS_PER_KIND).map(t => ({
      id: `out-${t.id}`,
      label: 'Leaving this week',
      detail: `${t.name} · ${t.roomBed}`,
      action: formatDate(t.checkOutDate),
      section: 'tenants' as const,
    })),
    ...unverified.slice(0, ITEMS_PER_KIND).map(t => ({
      id: `kyc-${t.id}`,
      label: 'ID check pending',
      detail: `${t.name} · ${t.propertyName}`,
      action: 'View',
      section: 'tenants' as const,
    })),
    ...oldComplaints.slice(0, ITEMS_PER_KIND).map(c => ({
      id: c.id,
      label: 'Complaint waiting',
      detail: `${c.title} · ${c.propertyName}`,
      action: 'View',
      section: 'complaints' as const,
    })),
  ];
}
