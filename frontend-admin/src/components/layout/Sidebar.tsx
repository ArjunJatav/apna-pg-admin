import React from 'react';
import {
  Building2,
  Boxes,
  CircleUserRound,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  canAccessSection,
  ROLE_CONSOLE_SUBTITLE,
} from '@/domain/permissions';
import type { AdminSection, DataSource } from '@/types/admin';
import type { AdminUser } from '@/types/auth';

interface NavItem {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'properties', label: 'PG Properties', icon: Building2 },
  { id: 'inventory', label: 'Buildings & Beds', icon: Boxes },
  { id: 'owners', label: 'Owners & Plans', icon: ShieldCheck },
  { id: 'tenants', label: 'Tenants & KYC', icon: Users },
  { id: 'billing', label: 'Rent & Utility Bills', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'complaints', label: 'Complaints & WhatsApp', icon: MessageSquareWarning },
];

const SUPER_ADMIN_NAV_LABELS: Partial<Record<AdminSection, string>> = {
  properties: 'All PG Properties',
  inventory: 'PG Buildings & Beds',
  owners: 'Owners & Plans',
  tenants: 'All Tenants',
  billing: 'All PG Billing',
  expenses: 'All PG Expenses',
  complaints: 'All PG Complaints',
};

interface SidebarProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  dataSource?: DataSource;
  user?: AdminUser;
  onSignOut?: () => void;
}

/** Left navigation rail displaying role-filtered section links and session footer. */
export function Sidebar({
  activeSection,
  onSelectSection,
  dataSource,
  user,
  onSignOut,
}: SidebarProps): React.JSX.Element {
  const role = user?.role ?? 'super_admin';
  const visibleItems = NAV_ITEMS.filter(item => canAccessSection(role, item.id));
  const sourceLabel = dataSource === 'supabase' ? 'Supabase Live' : 'Local Preview';
  const userInitials =
    user?.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase() ?? 'A';

  return (
    <GlassCard className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <Building2 size={20} />
        </span>
        <span className="brand-copy">
          <span className="brand-title">Apna PG</span>
          <span className="brand-subtitle">{ROLE_CONSOLE_SUBTITLE[role]}</span>
        </span>
      </div>

      <div className="sidebar-nav-group">
        <div className="sidebar-nav-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Admin sections">
          {visibleItems.map(item => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-item-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <span className="nav-item-label">
                  {role === 'super_admin' ? SUPER_ADMIN_NAV_LABELS[item.id] ?? item.label : item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        {user ? (
          <div className="sidebar-account">
            <span className="sidebar-user-avatar" aria-hidden="true">
              {userInitials || <CircleUserRound size={18} />}
            </span>
            <span className="sidebar-user">
              <span className="sidebar-user-name">{user.fullName}</span>
              <span className="sidebar-user-email">{user.email}</span>
            </span>
          </div>
        ) : null}
        <div className="sidebar-source">
          <span className="sidebar-source-label">Data source</span>
          <span className="sidebar-source-value">
            <span
              className={`sidebar-source-dot ${dataSource === 'supabase' ? 'live' : 'preview'}`}
              aria-hidden="true"
            />
            {sourceLabel}
          </span>
        </div>
        {onSignOut ? (
          <button type="button" className="sidebar-signout" onClick={onSignOut}>
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        ) : null}
      </div>
    </GlassCard>
  );
}
