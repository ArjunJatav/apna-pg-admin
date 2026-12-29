import React from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { ROLE_CONSOLE_SUBTITLE, sectionsFor, type Section } from '@/domain/permissions';
import type { ConsoleUser } from '@/types/auth';

const NAV_ITEMS: Record<Section, { label: string; icon: React.ComponentType<{ size?: number }> }> =
  {
    overview: { label: 'Overview', icon: LayoutDashboard },
    properties: { label: 'Properties', icon: Building2 },
    inventory: { label: 'Buildings & Beds', icon: Boxes },
    owners: { label: 'Owners & Users', icon: ShieldCheck },
    tenants: { label: 'Tenants & KYC', icon: Users },
    billing: { label: 'Rent & Bills', icon: CreditCard },
    expenses: { label: 'Expenses', icon: Wallet },
    complaints: { label: 'Complaints', icon: MessageSquareWarning },
    notices: { label: 'Notices', icon: Bell },
    plans: { label: 'Plans & Payments', icon: Receipt },
    broadcasts: { label: 'Broadcasts', icon: Megaphone },
    reports: { label: 'Reports', icon: BarChart3 },
    subscription: { label: 'My Plan', icon: Receipt },
    support: { label: 'Support', icon: LifeBuoy },
    settings: { label: 'Settings', icon: Settings },
  };

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

interface SidebarProps {
  user: ConsoleUser;
  activeSection: Section;
  onSelectSection: (section: Section) => void;
  onSignOut: () => void;
}

/** The menu: a rail on large screens, a scrolling bar at the bottom on phones. */
export function Sidebar({
  user,
  activeSection,
  onSelectSection,
  onSignOut,
}: SidebarProps): React.JSX.Element {
  return (
    <GlassCard className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <Building2 size={20} />
        </span>
        <span className="brand-copy">
          <span className="brand-title">Apna PG</span>
          <span className="brand-subtitle">{ROLE_CONSOLE_SUBTITLE[user.role]}</span>
        </span>
      </div>

      <nav className="sidebar-nav" aria-label="Sections">
        {sectionsFor(user).map(section => {
          const { label, icon: Icon } = NAV_ITEMS[section];
          const isActive = section === activeSection;
          return (
            <button
              key={section}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectSection(section)}>
              <span className="nav-item-icon" aria-hidden="true">
                <Icon size={17} />
              </span>
              <span className="nav-item-label">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-account">
          <span className="sidebar-user-avatar" aria-hidden="true">
            {initialsOf(user.fullName)}
          </span>
          <span className="sidebar-user">
            <span className="sidebar-user-name">{user.fullName}</span>
            <span className="sidebar-user-email">{user.email || user.phone}</span>
          </span>
        </div>
        <button type="button" className="sidebar-signout" onClick={onSignOut}>
          <LogOut size={15} />
          <span>Sign out</span>
        </button>
      </div>
    </GlassCard>
  );
}
