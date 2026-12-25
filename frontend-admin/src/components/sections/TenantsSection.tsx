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
  const [tenantFilter, setTenantFilter] = useState<'all' | TenantStatus | 'kyc_pending'>('all');
  const [tenantStep, setTenantStep] = useState(1);
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [occupation, setOccupation] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [deposit, setDeposit] = useState('');
  const [dueDay, setDueDay] = useState('5');
  const [checkoutId, setCheckoutId] = useState('');
  const [noticeDate, setNoticeDate] = useState('');
  const [leavingDate, setLeavingDate] = useState('');
  const [finalReading, setFinalReading] = useState('');
  const [checkoutDues, setCheckoutDues] = useState('');
  const [deductions, setDeductions] = useState('');
  const [rejectId, setRejectId] = useState('');
  const [rejectReason, setRejectReason] = useState('');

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
                  onClick={() => setRejectId(t.id)}>
                  {rejectId === t.id ? 'Reject reason?' : 'Reject'}
                </button>
              </>
            ) : null}
            {capabilities.canCheckOutTenant && t.status === 'active' ? (
              <button
                type="button"
                className="glass-pill action-btn-sm"
                onClick={() => {
                  setCheckoutId(t.id);
                  setLeavingDate(new Date().toISOString().slice(0, 10));
                }}>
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

  const filteredTenants = useMemo(() => tenants.filter(tenant => {
    if (tenantFilter === 'all') return true;
    if (tenantFilter === 'kyc_pending') return tenant.kycStatus === 'pending';
    return tenant.status === tenantFilter;
  }), [tenantFilter, tenants]);

  const duplicatePhone = phone.trim()
    ? tenants.some(tenant => tenant.phone.replace(/\D/g, '').slice(-10) === phone.replace(/\D/g, '').slice(-10))
    : false;

  async function handleOnboard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedProperty = properties.find(property => property.id === propertyId) ?? properties[0];
    const selectedBed = availableBeds.find(item => item.bed.id === bedId) ?? availableBeds[0];
    const parsedRent = Number.parseInt(monthlyRent, 10);
    if (
      !name.trim() ||
      !/^(\+91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/\s/g, '')) ||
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
          <div className="wizard-progress" aria-label="Add tenant progress">
            {[1, 2, 3, 4, 5, 6].map(step => (
              <button type="button" key={step} className={tenantStep === step ? 'active' : ''}
                onClick={() => setTenantStep(step)}>
                <span>{step}</span>
                {step === 1 ? 'Basic' : step === 2 ? 'Address' : step === 3 ? 'ID & photo'
                  : step === 4 ? 'Bed' : step === 5 ? 'Rent' : 'Review'}
              </button>
            ))}
          </div>
          <form onSubmit={handleOnboard} className="auth-form">
            {tenantStep === 1 ? (
              <div className="tenant-wizard-section">
                <div className="tenant-wizard-heading">
                  <h3>Tenant basics</h3>
                  <p>Add the tenant’s contact and personal information.</p>
                </div>
                <div className="inline-form-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-name">Full name *</label>
                    <input id="tenant-name" className="glass-input" value={name}
                      onChange={event => setName(event.target.value)} placeholder="Karan Verma" required />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-phone">Mobile number *</label>
                    <input id="tenant-phone" className="glass-input" value={phone}
                      onChange={event => setPhone(event.target.value)} placeholder="+91 98765 00112"
                      pattern="(\\+91[ -]?)?[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" required />
                    {duplicatePhone ? <span className="field-hint" role="alert">This phone number is already in use.</span> : null}
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-email">Email</label>
                    <input id="tenant-email" type="email" className="glass-input" value={email}
                      onChange={event => setEmail(event.target.value)} placeholder="tenant@email.com" />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-gender">Gender</label>
                    <select id="tenant-gender" className="glass-input" value={gender}
                      onChange={event => setGender(event.target.value)}>
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-work">Work or college</label>
                    <input id="tenant-work" className="glass-input" value={occupation}
                      onChange={event => setOccupation(event.target.value)} placeholder="Company or college" />
                  </div>
                </div>
              </div>
            ) : null}

            {tenantStep === 2 ? (
              <div className="tenant-wizard-section">
                <div className="tenant-wizard-heading">
                  <h3>Address and emergency contact</h3>
                  <p>Used for records and urgent contact.</p>
                </div>
                <div className="inline-form-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-address">Permanent address</label>
                    <textarea id="tenant-address" className="glass-input" rows={4} value={permanentAddress}
                      onChange={event => setPermanentAddress(event.target.value)} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-emergency">Emergency mobile *</label>
                    <input id="tenant-emergency" className="glass-input" inputMode="tel"
                      value={emergencyContact}
                      onChange={event => setEmergencyContact(event.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number" />
                  </div>
                </div>
              </div>
            ) : null}

            {tenantStep === 3 ? (
              <div className="tenant-wizard-section">
                <div className="tenant-wizard-heading">
                  <h3>Identity and photo</h3>
                  <p>Upload a clear ID and tenant photo. Aadhaar is stored privately.</p>
                </div>
                <div className="tenant-upload-grid">
                  <label className="tenant-upload-box" htmlFor="tenant-id-file">
                    <span>Upload ID & photo</span>
                    <small>PNG, JPG or PDF · multiple files allowed</small>
                    <input id="tenant-id-file" type="file" accept="image/*,.pdf" multiple />
                  </label>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-id">Aadhaar last 4 digits *</label>
                    <input id="tenant-id" className="glass-input" maxLength={4} inputMode="numeric"
                      value={idLastFour} onChange={event => setIdLastFour(event.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4821" required />
                  </div>
                </div>
              </div>
            ) : null}

            {tenantStep === 4 ? (
              <div className="tenant-wizard-section">
                <div className="tenant-wizard-heading">
                  <h3>Select bed</h3>
                  <p>Choose property and one available bed.</p>
                </div>
                <div className="inline-form-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-property">Property *</label>
                    <select id="tenant-property" className="glass-input"
                      value={propertyId || properties[0]?.id || ''}
                      onChange={event => { setPropertyId(event.target.value); setBedId(''); }} required>
                      {properties.map(property => (
                        <option key={property.id} value={property.id}>{property.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-room">Available bed *</label>
                    <select id="tenant-room" className="glass-input" value={bedId}
                      onChange={event => {
                        const selected = availableBeds.find(item => item.bed.id === event.target.value);
                        setBedId(event.target.value);
                        if (selected) setMonthlyRent(String(selected.bed.monthlyRent));
                      }}
                      required disabled={!availableBeds.length}>
                      <option value="">Select an available bed</option>
                      {availableBeds.map(item => (
                        <option key={item.bed.id} value={item.bed.id}>{item.label} · {formatInr(item.bed.monthlyRent)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {!availableBeds.length ? (
                  <p className="auth-alert auth-alert-error" role="alert">No empty beds are available for this property.</p>
                ) : null}
              </div>
            ) : null}

            {tenantStep === 5 ? (
              <div className="tenant-wizard-section">
                <div className="tenant-wizard-heading">
                  <h3>Rent and dates</h3>
                  <p>Set the monthly rent, deposit and billing date.</p>
                </div>
                <div className="inline-form-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-rent">Monthly rent (INR) *</label>
                    <input id="tenant-rent" type="number" min={500} className="glass-input"
                      value={monthlyRent} onChange={event => setMonthlyRent(event.target.value)} required />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-deposit">Security deposit (INR)</label>
                    <input id="tenant-deposit" type="number" min="0" className="glass-input"
                      value={deposit} onChange={event => setDeposit(event.target.value)} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-check-in">Joining date *</label>
                    <input id="tenant-check-in" type="date" className="glass-input"
                      value={checkInDate} onChange={event => setCheckInDate(event.target.value)} required />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-due-day">Rent due day *</label>
                    <input id="tenant-due-day" type="number" min="1" max="28" className="glass-input"
                      value={dueDay} onChange={event => setDueDay(event.target.value)} required />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tenant-status">Occupancy status</label>
                    <select id="tenant-status" className="glass-input" value={tenantStatus}
                      onChange={event => setTenantStatus(event.target.value as TenantStatus)}>
                      <option value="active">Checked in</option>
                      <option value="upcoming">Upcoming check-in</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : null}

            {tenantStep === 6 ? (
              <div className="tenant-wizard-section tenant-review">
                <div className="tenant-wizard-heading">
                  <h3>Review tenant</h3>
                  <p>Check details before adding the tenant.</p>
                </div>
                <div className="tenant-review-grid">
                  <div><span>Name</span><strong>{name || '—'}</strong></div>
                  <div><span>Phone</span><strong>{phone || '—'}</strong></div>
                  <div><span>Property</span><strong>{properties.find(property => property.id === propertyId)?.name || '—'}</strong></div>
                  <div><span>Bed</span><strong>{availableBeds.find(item => item.bed.id === bedId)?.label || '—'}</strong></div>
                  <div><span>Monthly rent</span><strong>{formatInr(Number(monthlyRent) || 0)}</strong></div>
                  <div><span>Deposit</span><strong>{formatInr(Number(deposit) || 0)}</strong></div>
                  <div><span>Joining date</span><strong>{checkInDate}</strong></div>
                  <div><span>KYC</span><strong>Pending</strong></div>
                </div>
              </div>
            ) : null}
            <div className="inline-form-actions">
              <button type="button" className="glass-pill action-btn-sm"
                onClick={() => window.localStorage.setItem('apna-tenant-draft', JSON.stringify({
                  name, phone, email, gender, occupation, permanentAddress, emergencyContact,
                  propertyId, bedId, monthlyRent, deposit, dueDay, checkInDate,
                }))}>Save draft</button>
              {tenantStep > 1 ? (
                <button type="button" className="glass-pill action-btn-sm"
                  onClick={() => setTenantStep(current => current - 1)}>Back</button>
              ) : null}
              {tenantStep < 6 ? (
                <button type="button" className="primary-btn action-btn-lg"
                  disabled={
                    (tenantStep === 1 && (!name.trim() || !phone.trim()))
                    || (tenantStep === 3 && idLastFour.length !== 4)
                    || (tenantStep === 4 && (!bedId || !availableBeds.length))
                  }
                  onClick={() => setTenantStep(current => current + 1)}>Continue</button>
              ) : (
                <button type="submit" className="primary-btn action-btn-lg"
                  disabled={!name.trim() || !phone.trim() || !bedId || !availableBeds.length}>
                  Add Tenant
                </button>
              )}
            </div>
          </form>
        </GlassCard>
      ) : null}
      {checkoutId ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Tenant Checkout</h2>
            <button type="button" className="glass-pill action-btn-sm" onClick={() => setCheckoutId('')}>
              <X size={13} />
            </button>
          </div>
          <div className="inline-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="checkout-notice">Notice date</label>
              <input id="checkout-notice" type="date" className="glass-input"
                value={noticeDate} onChange={event => setNoticeDate(event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="checkout-leaving">Leaving date</label>
              <input id="checkout-leaving" type="date" className="glass-input"
                value={leavingDate} onChange={event => setLeavingDate(event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="checkout-reading">Final electricity reading</label>
              <input id="checkout-reading" type="number" min="0" className="glass-input"
                value={finalReading} onChange={event => setFinalReading(event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="checkout-dues">Dues (INR)</label>
              <input id="checkout-dues" type="number" min="0" className="glass-input"
                value={checkoutDues} onChange={event => setCheckoutDues(event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="checkout-deductions">Deductions (INR)</label>
              <input id="checkout-deductions" type="number" min="0" className="glass-input"
                value={deductions} onChange={event => setDeductions(event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label">Refund amount</label>
              <strong>{formatInr(Math.max(0, Number(deposit || 0) - Number(checkoutDues || 0) - Number(deductions || 0)))}</strong>
            </div>
          </div>
          <div className="inline-form-actions">
            <button type="button" className="glass-pill action-btn-sm" onClick={() => setCheckoutId('')}>Cancel</button>
            <button type="button" className="primary-btn action-btn-sm" disabled={!leavingDate}
              onClick={() => {
                void onCheckOut(checkoutId, leavingDate);
                setCheckoutId('');
              }}>Confirm checkout & free bed</button>
          </div>
        </GlassCard>
      ) : null}
      {rejectId ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Reject KYC</h2>
            <button type="button" className="glass-pill action-btn-sm" onClick={() => setRejectId('')}>
              <X size={13} />
            </button>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="kyc-reject-reason">Rejection reason</label>
            <textarea id="kyc-reject-reason" className="glass-input" rows={3}
              value={rejectReason} onChange={event => setRejectReason(event.target.value)} />
          </div>
          <div className="inline-form-actions">
            <button type="button" className="primary-btn action-btn-sm"
              disabled={!rejectReason.trim()}
              onClick={() => {
                void onUpdateKyc(rejectId, 'rejected');
                setRejectId('');
                setRejectReason('');
              }}>Confirm rejection</button>
          </div>
        </GlassCard>
      ) : null}
      <div className="section-filter-bar" aria-label="Tenant filters">
        {([
          ['all', 'All'],
          ['active', 'Active'],
          ['upcoming', 'Joining Soon'],
          ['inactive', 'Left'],
          ['kyc_pending', 'KYC Pending'],
        ] as const).map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={`glass-pill action-btn-sm ${tenantFilter === value ? 'active' : ''}`}
            onClick={() => setTenantFilter(value)}>
            {label}
          </button>
        ))}
      </div>
      <DataTable
        title={capabilities.canVerifyKyc ? 'Tenants & KYC Compliance' : 'My PG Tenants'}
        rows={filteredTenants}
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
