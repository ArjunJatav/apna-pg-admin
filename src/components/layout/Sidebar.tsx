import React from 'react';
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import type { AdminSection, DataSource } from '@/types/admin';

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
}

/** Left navigation rail displaying brand header, section links, and active data source. */
export function Sidebar({
  activeSection,
  onSelectSection,
  dataSource,
}: SidebarProps): React.JSX.Element {
  const sourceLabel = dataSource === 'supabase' ? 'Supabase Live' : 'Local Preview';

  return (
    <GlassCard className="sidebar">
      <div>
        <div className="brand-title">Apna PG</div>
        <div className="brand-subtitle">Super Admin Console</div>
      </div>

      <nav className="sidebar-nav" aria-label="Admin sections">
        {NAV_ITEMS.map(item => {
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
        Data Source: <strong className="sidebar-source-value">{sourceLabel}</strong>
      </div>
    </GlassCard>
  );
}
