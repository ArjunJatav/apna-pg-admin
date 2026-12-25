import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Building2, IndianRupee, Users, Wrench } from 'lucide-react';
import type { AdminSection } from '@/types/admin';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatInr } from '@/lib/formatters';
import type {
  AdminActivity,
  AdminComplaint,
  AdminDataset,
  AdminInvoice,
  AdminMetrics,
  AdminProperty,
  AdminTenant,
} from '@/types/admin';
import type { UserRole } from '@/types/auth';

interface OverviewSectionProps {
  metrics: AdminMetrics;
  properties: AdminProperty[];
  role: UserRole;
  userName: string;
  dataset: AdminDataset;
  onNavigate: (section: AdminSection) => void;
}

function formatMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' })
    .format(new Date(year, month - 1, 1));
}

function formatIstDate(value: string): string {
  if (!value) return '-';
  const date = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
      .format(new Date())
      .replace(/^24/, '00'),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Role-aware Overview dashboard with property and month-aware operational KPIs. */
export function OverviewSection({
  metrics,
  properties,
  role,
  userName,
  dataset,
  onNavigate,
}: OverviewSectionProps): React.JSX.Element {
  const isSuperAdmin = role === 'super_admin';
  const [propertyId, setPropertyId] = useState('all');
  const [month, setMonth] = useState(formatMonthKey(new Date()));
  const [showAllActivity, setShowAllActivity] = useState(false);

  const selectedPropertyIds = useMemo(
    () => new Set(propertyId === 'all'
      ? properties.filter(property => property.status === 'active').map(property => property.id)
      : [propertyId]),
    [properties, propertyId],
  );

  const selectedProperties = useMemo(
    () => properties.filter(property => selectedPropertyIds.has(property.id)),
    [properties, selectedPropertyIds],
  );

  const selectedInvoices = useMemo(
    () => dataset.invoices.filter(invoice =>
      selectedPropertyIds.has(invoice.propertyId) && invoice.billingMonth === month),
    [dataset.invoices, selectedPropertyIds, month],
  );

  const selectedPayments = useMemo(
    () => dataset.payments.filter(payment =>
      selectedPropertyIds.has(payment.propertyId) && payment.receivedAt.slice(0, 7) === month),
    [dataset.payments, selectedPropertyIds, month],
  );

  const selectedExpenses = useMemo(
    () => dataset.expenses.filter(expense =>
      selectedPropertyIds.has(expense.propertyId)
      && expense.status === 'active'
      && expense.expenseDate.startsWith(month)),
    [dataset.expenses, selectedPropertyIds, month],
  );

  const selectedTenants = useMemo(
    () => dataset.tenants.filter(tenant => selectedPropertyIds.has(tenant.propertyId)),
    [dataset.tenants, selectedPropertyIds],
  );

  const selectedComplaints = useMemo(
    () => dataset.complaints.filter(complaint => selectedPropertyIds.has(complaint.propertyId)),
    [dataset.complaints, selectedPropertyIds],
  );

  const occupiedBeds = selectedProperties.reduce((sum, property) => sum + property.occupiedBeds, 0);
  const totalBeds = selectedProperties.reduce((sum, property) => sum + property.totalBeds, 0);
  const emptyBeds = Math.max(0, totalBeds - occupiedBeds);
  const pendingRent = selectedInvoices.reduce((sum, invoice) => sum + invoice.balanceDue, 0);
  const collected = selectedPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const openComplaints = selectedComplaints.filter(complaint => complaint.status !== 'resolved').length;
  const expenseTotal = selectedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const profit = collected - expenseTotal;
  const occupancy = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const buildings = dataset.buildings.filter(building =>
    selectedPropertyIds.has(building.propertyId));
  const buildingIds = new Set(buildings.map(building => building.id));
  const floors = dataset.floors.filter(floor => buildingIds.has(floor.buildingId));
  const floorIds = new Set(floors.map(floor => floor.id));
  const rooms = dataset.rooms.filter(room => floorIds.has(room.floorId));
  const roomIds = new Set(rooms.map(room => room.id));
  const selectedBeds = dataset.beds.filter(bed => roomIds.has(bed.roomId));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const overdueInvoices = selectedInvoices.filter(invoice =>
    invoice.status === 'overdue' || (invoice.balanceDue > 0 && invoice.status !== 'paid'));
  const upcomingCheckIns = selectedTenants.filter(tenant => {
    if (tenant.status !== 'upcoming') return false;
    const date = new Date(`${tenant.checkInDate}T00:00:00+05:30`);
    return date >= today && date <= nextWeek;
  });
  const upcomingCheckOuts = selectedTenants.filter(tenant => {
    if (!tenant.checkOutDate || tenant.status !== 'active') return false;
    const date = new Date(`${tenant.checkOutDate}T00:00:00+05:30`);
    return date >= today && date <= nextWeek;
  });
  const pendingKyc = selectedTenants.filter(tenant => tenant.kycStatus === 'pending');
  const oldComplaints = selectedComplaints.filter(complaint => {
    if (complaint.status === 'resolved') return false;
    const created = new Date(`${complaint.createdAt}T00:00:00+05:30`);
    return created.getTime() <= today.getTime() - (48 * 60 * 60 * 1000);
  });

  const attentionItems: Array<{ id: string; label: string; detail: string; action: string; section: AdminSection }> =
    [
      ...overdueInvoices.slice(0, 3).map(invoice => ({
        id: `rent-${invoice.id}`,
        label: 'Overdue rent',
        detail: `${invoice.tenantName} · ${invoice.propertyName}`,
        action: formatInr(invoice.balanceDue),
        section: 'billing' as AdminSection,
      })),
      ...upcomingCheckIns.slice(0, 3).map(tenant => ({
        id: `in-${tenant.id}`,
        label: 'Check-in in 7 days',
        detail: `${tenant.name} · ${tenant.roomBed}`,
        action: formatIstDate(tenant.checkInDate),
        section: 'tenants' as AdminSection,
      })),
      ...upcomingCheckOuts.slice(0, 3).map(tenant => ({
        id: `out-${tenant.id}`,
        label: 'Check-out in 7 days',
        detail: `${tenant.name} · ${tenant.roomBed}`,
        action: formatIstDate(tenant.checkOutDate ?? ''),
        section: 'tenants' as AdminSection,
      })),
      ...pendingKyc.slice(0, 3).map(tenant => ({
        id: `kyc-${tenant.id}`,
        label: 'Pending KYC',
        detail: `${tenant.name} · ${tenant.propertyName}`,
        action: 'Review',
        section: 'tenants' as AdminSection,
      })),
      ...oldComplaints.slice(0, 3).map(complaint => ({
        id: `complaint-${complaint.id}`,
        label: 'Old complaint',
        detail: `${complaint.title} · ${complaint.propertyName}`,
        action: 'Resolve',
        section: 'complaints' as AdminSection,
      })),
    ];

  const chartData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const key = formatMonthKey(date);
      return {
        key,
        label: formatMonthLabel(key),
        collection: dataset.payments
          .filter(payment => selectedPropertyIds.has(payment.propertyId) && payment.receivedAt.slice(0, 7) === key)
          .reduce((sum, payment) => sum + payment.amount, 0),
        expense: dataset.expenses
          .filter(expense => selectedPropertyIds.has(expense.propertyId)
            && expense.status === 'active'
            && expense.expenseDate.startsWith(key))
          .reduce((sum, expense) => sum + expense.amount, 0),
      };
    });
  }, [dataset.expenses, dataset.payments, selectedPropertyIds]);

  const chartMax = Math.max(1, ...chartData.flatMap(item => [item.collection, item.expense]));
  const activities: AdminActivity[] = showAllActivity
    ? dataset.activities
    : dataset.activities.slice(0, 6);

  const firstName = userName.trim().split(/\s+/)[0] || 'there';

  return (
    <>
      <div className="overview-header">
        <div>
          <p className="section-eyebrow">{isSuperAdmin ? 'Platform overview' : 'PG overview'}</p>
          <h1 className="overview-greeting">{getGreeting()}, {firstName}</h1>
          <p className="cell-muted">
            {isSuperAdmin
              ? 'Review performance across every PG account.'
              : 'A summary of your properties and daily operations.'}
          </p>
        </div>
        <div className="overview-filters">
          <label>
            <span>{isSuperAdmin ? 'PG account' : 'Property'}</span>
            <select className="glass-input" value={propertyId} onChange={event => setPropertyId(event.target.value)}>
              <option value="all">{isSuperAdmin ? 'All PG accounts' : 'All properties'}</option>
              {properties.map(property => (
                <option key={property.id} value={property.id}>{property.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Month</span>
            <input
              className="glass-input"
              type="month"
              value={month}
              onChange={event => setMonth(event.target.value)}
            />
          </label>
        </div>
      </div>

      <GlassCard className="quick-actions-card">
        <div className="table-header-row">
          <h2 className="section-title">{isSuperAdmin ? 'Platform management' : 'Quick Actions'}</h2>
        </div>
        <div className="quick-actions">
          {isSuperAdmin ? (
            <button type="button" className="primary-btn action-btn-sm" onClick={() => onNavigate('owners')}>
              Manage PG owners and plans
            </button>
          ) : (
            <>
              <button type="button" className="primary-btn action-btn-sm" onClick={() => onNavigate('tenants')}>Add Tenant</button>
              <button type="button" className="primary-btn action-btn-sm" onClick={() => onNavigate('billing')}>Record Payment</button>
              <button type="button" className="primary-btn action-btn-sm" onClick={() => onNavigate('expenses')}>Add Expense</button>
              <button type="button" className="primary-btn action-btn-sm" onClick={() => onNavigate('complaints')}>Add Complaint</button>
            </>
          )}
        </div>
      </GlassCard>

      <div className="overview-primary-grid">
        <button type="button" className="overview-kpi-card" onClick={() => onNavigate('inventory')}>
          <span className="overview-kpi-icon"><Building2 size={18} /></span>
          <span className="overview-kpi-label">{isSuperAdmin ? 'Empty Beds Across PGs' : 'Empty Beds'}</span>
          <strong className="overview-kpi-value">{emptyBeds}</strong>
          <span className="overview-kpi-link">View beds <ArrowRight size={14} /></span>
        </button>
        <button type="button" className="overview-kpi-card" onClick={() => onNavigate('billing')}>
          <span className="overview-kpi-icon"><IndianRupee size={18} /></span>
          <span className="overview-kpi-label">{isSuperAdmin ? 'Pending Rent Across PGs' : 'Pending Rent'}</span>
          <strong className="overview-kpi-value">{formatInr(pendingRent)}</strong>
          <span className="overview-kpi-link">View bills <ArrowRight size={14} /></span>
        </button>
        <button type="button" className="overview-kpi-card" onClick={() => onNavigate('billing')}>
          <span className="overview-kpi-icon"><IndianRupee size={18} /></span>
          <span className="overview-kpi-label">{isSuperAdmin ? 'Collected Across PGs' : 'Collected This Month'}</span>
          <strong className="overview-kpi-value">{formatInr(collected)}</strong>
          <span className="overview-kpi-link">View payments <ArrowRight size={14} /></span>
        </button>
        <button type="button" className="overview-kpi-card" onClick={() => onNavigate('complaints')}>
          <span className="overview-kpi-icon"><Wrench size={18} /></span>
          <span className="overview-kpi-label">{isSuperAdmin ? 'Open Complaints Across PGs' : 'Open Complaints'}</span>
          <strong className="overview-kpi-value">{openComplaints}</strong>
          <span className="overview-kpi-link">View complaints <ArrowRight size={14} /></span>
        </button>
      </div>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Needs attention</h2>
        </div>
        {attentionItems.length ? (
          <div className="overview-attention-list">
            {attentionItems.map(item => (
              <div className="overview-attention-row" key={item.id}>
                <span className="overview-attention-icon"><AlertCircle size={16} /></span>
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                <button type="button" className="glass-pill action-btn-sm" onClick={() => onNavigate(item.section)}>
                  {item.action}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="cell-muted">Nothing needs attention.</p>
        )}
      </GlassCard>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Key numbers</h2>
        </div>
        <div className="overview-secondary-grid">
          <div><span>Properties</span><strong>{selectedProperties.length}</strong></div>
          <div><span>Buildings</span><strong>{buildings.length}</strong></div>
          <div><span>Rooms</span><strong>{rooms.length}</strong></div>
          <div><span>Total beds</span><strong>{totalBeds}</strong></div>
          <div><span>Occupied beds</span><strong>{occupiedBeds}</strong></div>
          <div><span>Occupancy</span><strong>{occupancy}%</strong></div>
          <div><span>Active tenants</span><strong>{selectedTenants.filter(tenant => tenant.status === 'active').length}</strong></div>
          <div><span>Expenses</span><strong>{formatInr(expenseTotal)}</strong></div>
          <div><span>Profit</span><strong className={profit < 0 ? 'text-negative' : ''}>{formatInr(profit)}</strong></div>
        </div>
      </GlassCard>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Collection vs expenses</h2>
          <div className="overview-chart-legend">
            <span><i className="collection-dot" />Collection</span>
            <span><i className="expense-dot" />Expenses</span>
          </div>
        </div>
        <div className="overview-chart" role="img" aria-label="Six month collection and expense chart">
          {chartData.map(item => (
            <div className="overview-chart-column" key={item.key}>
              <div className="overview-chart-bars">
                <span className="overview-chart-bar collection" style={{ height: `${(item.collection / chartMax) * 100}%` }} title={formatInr(item.collection)} />
                <span className="overview-chart-bar expense" style={{ height: `${(item.expense / chartMax) * 100}%` }} title={formatInr(item.expense)} />
              </div>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Recent activity</h2>
          {dataset.activities.length > 6 ? (
            <button type="button" className="glass-pill action-btn-sm" onClick={() => setShowAllActivity(value => !value)}>
              {showAllActivity ? 'Show less' : 'View all'}
            </button>
          ) : null}
        </div>
        {activities.length ? (
          <div className="overview-activity-list">
            {activities.map(activity => (
              <div className="overview-activity-row" key={activity.id}>
                <span className="overview-activity-dot" />
                <div>
                  <strong>{activity.title}</strong>
                  <span>{activity.details}</span>
                </div>
                <time>{formatIstDate(activity.occurredAt)}</time>
              </div>
            ))}
          </div>
        ) : (
          <p className="cell-muted">No recent activity.</p>
        )}
      </GlassCard>
    </>
  );
}
