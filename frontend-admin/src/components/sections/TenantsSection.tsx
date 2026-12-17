'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewTenantInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getKycStatusMeta } from '@/lib/formatters';
import type {
  AdminBed,
  AdminBuilding,
  AdminFloor,
  AdminProperty,
  AdminRoom,
  AdminTenant,
  KycStatus,
  TenantStatus,
} from '@/types/admin';

interface TenantsSectionProps {
  tenants: AdminTenant[];
  properties: AdminProperty[];
  buildings: AdminBuilding[];
  floors: AdminFloor[];
  rooms: AdminRoom[];
  beds: AdminBed[];
  capabilities: RoleCapabilities;
  onUpdateKyc: (
    id: string,
    status: Extract<KycStatus, 'verified' | 'rejected'>,
  ) => void | Promise<boolean>;
  onAddTenant: (payload: NewTenantInput) => void | Promise<boolean>;
  onCheckIn: (id: string, checkInDate: string) => void | Promise<boolean>;
  onCheckOut: (id: string, checkOutDate: string) => void | Promise<boolean>;
}

/** Tenant directory supporting PG Owner onboarding and Super Admin KYC compliance review. */
export function TenantsSection({
  tenants,
  properties,
  buildings,
  floors,
  rooms,
  beds,
  capabilities,
  onUpdateKyc,
  onAddTenant,
  onCheckIn,
  onCheckOut,
}: TenantsSectionProps): React.JSX.Element {
  const [showOnboardForm, setShowOnboardForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const [bedId, setBedId] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('8500');
  const [idLastFour, setIdLastFour] = useState('');
  const [tenantStatus, setTenantStatus] = useState<TenantStatus>('active');
  const [checkInDate, setCheckInDate] = useState(new Date().toISOString().slice(0, 10));

  const availableBeds = beds
    .filter(bed => bed.status === 'available')
    .flatMap(bed => {
      const room = rooms.find(item => item.id === bed.roomId);
      const floor = room && floors.find(item => item.id === room.floorId);
      const building = floor && buildings.find(item => item.id === floor.buildingId);
      if (!room || building?.propertyId !== propertyId) return [];
      return [{ bed, room, label: `${room.roomNumber} · Bed ${bed.bedNumber}` }];
    });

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
      { key: 'status', header: 'Status', render: t => t.status.replace('_', ' ') },
      {
        key: 'kyc',
        header: 'KYC',
        render: t => {
          const meta = getKycStatusMeta(t.kycStatus);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
    ];

    if (capabilities.canVerifyKyc || capabilities.canCheckOutTenant) {
      base.push({
        key: 'action',
        header: 'Actions',
        render: t => (
          <div className="table-actions">
            {capabilities.canVerifyKyc ? (
              <>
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
              </>
            ) : null}
            {capabilities.canCheckOutTenant && t.status === 'active' ? (
              <button
                type="button"
                className="glass-pill action-btn-sm"
                onClick={() => onCheckOut(t.id, new Date().toISOString().slice(0, 10))}>
                Check out
              </button>
            ) : null}
            {capabilities.canCheckOutTenant && t.status === 'upcoming' ? (
              <button
                type="button"
                className="primary-btn action-btn-sm"
                onClick={() => onCheckIn(t.id, new Date().toISOString().slice(0, 10))}>
                Check in
              </button>
            ) : null}
          </div>
        ),
      });
    }

    return base;
  }, [capabilities.canCheckOutTenant, capabilities.canVerifyKyc, onCheckIn, onCheckOut, onUpdateKyc]);

  async function handleOnboard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedProperty = properties.find(property => property.id === propertyId) ?? properties[0];
    const selectedBed = availableBeds.find(item => item.bed.id === bedId) ?? availableBeds[0];
    const parsedRent = Number.parseInt(monthlyRent, 10);
    if (
      !name.trim() ||
      !phone.trim() ||
      !selectedProperty ||
      !selectedBed ||
      Number.isNaN(parsedRent)
    ) {
      return;
    }

    const digits = idLastFour.replace(/\D/g, '').slice(-4).padStart(4, '0');
    const saved = await onAddTenant({
      propertyId: selectedProperty.id,
      bedId: selectedBed.bed.id,
      name: name.trim(),
      phone: phone.trim(),
      propertyName: selectedProperty.name,
      roomBed: selectedBed.label,
      monthlyRent: parsedRent,
      status: tenantStatus,
      checkInDate,
      checkOutDate: null,
      idMasked: `XXXX-XXXX-${digits}`,
    });
    if (saved === false) {
      return;
    }
    setName('');
    setPhone('');
    setBedId('');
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
                  value={propertyId || properties[0]?.id || ''}
                  onChange={event => {
                    setPropertyId(event.target.value);
                    setBedId('');
                  }}
                  required>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-room">
                  Room &amp; Bed
                </label>
                <select
                  id="tenant-room"
                  className="glass-input"
                  value={bedId}
                  onChange={event => {
                    const selected = availableBeds.find(item => item.bed.id === event.target.value);
                    setBedId(event.target.value);
                    if (selected) setMonthlyRent(String(selected.bed.monthlyRent));
                  }}
                  required
                  disabled={!availableBeds.length}>
                  <option value="">Select an available bed</option>
                  {availableBeds.map(item => (
                    <option key={item.bed.id} value={item.bed.id}>
                      {item.label} · {formatInr(item.bed.monthlyRent)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-status">
                  Occupancy status
                </label>
                <select
                  id="tenant-status"
                  className="glass-input"
                  value={tenantStatus}
                  onChange={event => setTenantStatus(event.target.value as TenantStatus)}>
                  <option value="active">Checked in</option>
                  <option value="upcoming">Upcoming check-in</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="tenant-check-in">
                  Check-in date
                </label>
                <input
                  id="tenant-check-in"
                  className="glass-input"
                  type="date"
                  value={checkInDate}
                  onChange={event => setCheckInDate(event.target.value)}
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
