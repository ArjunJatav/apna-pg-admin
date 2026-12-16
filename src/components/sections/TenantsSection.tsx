'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewTenantInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getKycStatusMeta } from '@/lib/formatters';
import type { AdminProperty, AdminTenant, KycStatus } from '@/types/admin';

interface TenantsSectionProps {
  tenants: AdminTenant[];
  properties: AdminProperty[];
  capabilities: RoleCapabilities;
  onUpdateKyc: (id: string, status: Extract<KycStatus, 'verified' | 'rejected'>) => void;
  onAddTenant: (payload: NewTenantInput) => void;
}

/** Tenant directory supporting PG Owner onboarding and Super Admin KYC compliance review. */
export function TenantsSection({
  tenants,
  properties,
  capabilities,
  onUpdateKyc,
  onAddTenant,
}: TenantsSectionProps): React.JSX.Element {
  const [showOnboardForm, setShowOnboardForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyName, setPropertyName] = useState(properties[0]?.name ?? '');
  const [roomBed, setRoomBed] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('8500');
  const [idLastFour, setIdLastFour] = useState('');

  const columns = useMemo<Array<TableColumn<AdminTenant>>>(() => {
    const base: Array<TableColumn<AdminTenant>> = [
      {
        key: 'tenant',
        header: 'Tenant',
        render: t => (
          <>
            <div className="cell-strong">{t.name}</div>
            <div className="cell-muted">{t.phone}</div>
          </>
        ),
      },
      {
        key: 'room',
        header: 'Property / Bed',
        render: t => `${t.propertyName} · ${t.roomBed}`,
      },
      { key: 'idMasked', header: 'ID (Masked)', render: t => t.idMasked },
      { key: 'rent', header: 'Rent', render: t => formatInr(t.monthlyRent) },
      {
        key: 'kyc',
        header: 'KYC',
        render: t => {
          const meta = getKycStatusMeta(t.kycStatus);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
    ];

    if (capabilities.canVerifyKyc) {
      base.push({
        key: 'action',
        header: 'Compliance',
        render: t => (
          <div className="table-actions">
            <button
              type="button"
              className="primary-btn action-btn-sm"
              onClick={() => onUpdateKyc(t.id, 'verified')}>
              Verify
            </button>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => onUpdateKyc(t.id, 'rejected')}>
              Reject
            </button>
          </div>
        ),
      });
    }

    return base;
  }, [capabilities.canVerifyKyc, onUpdateKyc]);

  function handleOnboard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedProperty = propertyName || properties[0]?.name || '';
    const parsedRent = Number.parseInt(monthlyRent, 10);
    if (!name.trim() || !phone.trim() || !selectedProperty || !roomBed.trim() || Number.isNaN(parsedRent)) {
      return;
    }

    const digits = idLastFour.replace(/\D/g, '').slice(-4).padStart(4, '0');
    onAddTenant({
      name: name.trim(),
      phone: phone.trim(),
      propertyName: selectedProperty,
      roomBed: roomBed.trim(),
      monthlyRent: parsedRent,
      idMasked: `XXXX-XXXX-${digits}`,
    });
    setName('');
    setPhone('');
    setRoomBed('');
    setIdLastFour('');
    setShowOnboardForm(false);
  }

  return (
    <>
      {capabilities.canOnboardTenant && showOnboardForm ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Onboard New Tenant</h2>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => setShowOnboardForm(false)}>
              <X size={13} />
            </button>
          </div>
          <form onSubmit={handleOnboard} className="auth-form">
            <div className="inline-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-name">
                  Tenant Name
                </label>
                <input
                  id="tenant-name"
                  className="glass-input"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Karan Verma"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-phone">
                  Phone
                </label>
                <input
                  id="tenant-phone"
                  className="glass-input"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91 98765 00112"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-property">
                  Property
                </label>
                <select
                  id="tenant-property"
                  className="glass-input"
                  value={propertyName || properties[0]?.name || ''}
                  onChange={e => setPropertyName(e.target.value)}
                  required>
                  {properties.map(p => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-room">
                  Room &amp; Bed
                </label>
                <input
                  id="tenant-room"
                  className="glass-input"
                  value={roomBed}
                  onChange={e => setRoomBed(e.target.value)}
                  placeholder="103 · Bed 1"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-rent">
                  Monthly Rent (INR)
                </label>
                <input
                  id="tenant-rent"
                  type="number"
                  min={500}
                  className="glass-input"
                  value={monthlyRent}
                  onChange={e => setMonthlyRent(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-id">
                  ID Last 4 Digits
                </label>
                <input
                  id="tenant-id"
                  className="glass-input"
                  maxLength={4}
                  value={idLastFour}
                  onChange={e => setIdLastFour(e.target.value)}
                  placeholder="4821"
                  required
                />
              </div>
            </div>
            <div className="inline-form-actions">
              <button type="submit" className="primary-btn action-btn-sm">
                Add Tenant (Pending KYC)
              </button>
            </div>
          </form>
        </GlassCard>
      ) : null}

      <DataTable
        title={capabilities.canVerifyKyc ? 'Tenants & KYC Compliance' : 'My PG Tenants'}
        rows={tenants}
        columns={columns}
        getRowKey={t => t.id}
        headerAction={
          capabilities.canOnboardTenant && properties.length > 0 && !showOnboardForm ? (
            <button
              type="button"
              className="primary-btn action-btn-sm btn-with-icon"
              onClick={() => setShowOnboardForm(true)}>
              <Plus size={13} />
              <span>Onboard Tenant</span>
            </button>
          ) : null
        }
        emptyMessage="No tenants match your search."
      />
    </>
  );
}
