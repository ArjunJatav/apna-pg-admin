import React from 'react';
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  canAccessSection,
  ROLE_CONSOLE_SUBTITLE,
  ROLE_DISPLAY_LABEL,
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
  { id: 'owners', label: 'Owners & Plans', icon: ShieldCheck },
  { id: 'tenants', label: 'Tenants & KYC', icon: Users },
  { id: 'billing', label: 'Rent & Utility Bills', icon: CreditCard },
  { id: 'complaints', label: 'Complaints & WhatsApp', icon: MessageSquareWarning },
];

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

  return (
    <GlassCard className="sidebar">
      <div>
        <div className="brand-title">Apna PG</div>
        <div className="brand-subtitle">{ROLE_CONSOLE_SUBTITLE[role]}</div>
      </div>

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
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        {user ? (
          <div className="sidebar-user">
            <span className="sidebar-role-badge">{ROLE_DISPLAY_LABEL[user.role]}</span>
            <span className="sidebar-user-name">{user.fullName}</span>
            <span className="sidebar-user-email">{user.email}</span>
          </div>
        ) : null}
        <div>
          Data Source: <strong className="sidebar-source-value">{sourceLabel}</strong>
        </div>
        {onSignOut ? (
          <button type="button" className="glass-pill signout-btn" onClick={onSignOut}>
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        ) : null}
      </div>
    </GlassCard>
  );
}
