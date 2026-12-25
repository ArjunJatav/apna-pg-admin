'use client';

import React, { useMemo, useState } from 'react';
import { Building2, Plus, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewPropertyInput, UpdatePropertyInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminProperty } from '@/types/admin';

interface PropertiesSectionProps {
  properties: AdminProperty[];
  ownerName: string;
  capabilities: RoleCapabilities;
  onToggleArchive: (id: string) => void | Promise<boolean>;
  onAddProperty: (payload: NewPropertyInput) => void | Promise<boolean>;
  onUpdateProperty: (
    id: string,
    payload: UpdatePropertyInput,
  ) => void | Promise<boolean>;
}

/** Manages PG property inventory with Super Admin governance and PG Owner property creation. */
export function PropertiesSection({
  properties,
  ownerName,
  capabilities,
  onToggleArchive,
  onAddProperty,
  onUpdateProperty,
}: PropertiesSectionProps): React.JSX.Element {
  const [showAddForm, setShowAddForm] = useState(false);
  const [editing, setEditing] = useState<AdminProperty | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [pgType, setPgType] = useState<NewPropertyInput['pgType']>('co_living');
  const [pinCode, setPinCode] = useState('');
  const [amenities, setAmenities] = useState('');
  const [foodAvailable, setFoodAvailable] = useState(false);
  const [houseRules, setHouseRules] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [propertyStep, setPropertyStep] = useState(1);

  const columns = useMemo<Array<TableColumn<AdminProperty>>>(() => {
    const base: Array<TableColumn<AdminProperty>> = [
      { key: 'name', header: 'Property', cellClassName: 'cell-strong', render: p => p.name },
      { key: 'owner', header: 'Owner', render: p => p.ownerName },
      { key: 'city', header: 'City', render: p => p.city },
      { key: 'beds', header: 'Beds', render: p => `${p.occupiedBeds}/${p.totalBeds}` },
      { key: 'revenue', header: 'Revenue', render: p => formatInr(p.monthlyRevenue) },
      {
        key: 'status',
        header: 'Status',
        render: p => {
          const meta = getPropertyStatusMeta(p.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
    ];

    if (capabilities.canCreateProperty) {
      base.push({
        key: 'edit',
        header: 'Details',
        render: property => (
          <button
            type="button"
            className="glass-pill action-btn-sm"
            onClick={() => {
              setShowAddForm(false);
              setEditing(property);
            }}>
            Edit
          </button>
        ),
      });
    }

    if (capabilities.canArchiveProperties) {
      base.push({
        key: 'action',
        header: 'Action',
        render: p => (
          <button
            type="button"
            className="glass-pill action-btn-sm"
            onClick={() => onToggleArchive(p.id)}>
            {p.status === 'active' ? 'Archive' : 'Restore'}
          </button>
        ),
      });
    }

    return base;
  }, [capabilities.canArchiveProperties, capabilities.canCreateProperty, onToggleArchive]);

  function updateEditing<K extends keyof UpdatePropertyInput>(
    key: K,
    value: UpdatePropertyInput[K],
  ) {
    setEditing(current => (current ? { ...current, [key]: value } : current));
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const saved = await onUpdateProperty(editing.id, {
      name: editing.name.trim(),
      city: editing.city.trim(),
      address: editing.address.trim(),
      description: editing.description.trim(),
      pgType: editing.pgType,
      rules: editing.rules.trim(),
      checkInTime: editing.checkInTime,
      checkOutTime: editing.checkOutTime,
      amenities: editing.amenities,
      latitude: editing.latitude,
      longitude: editing.longitude,
    });
    if (saved !== false) setEditing(null);
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedCity = city.trim();
    if (!trimmedName || !trimmedCity || !address.trim()) {
      return;
    }

    const saved = await onAddProperty({
      name: trimmedName,
      ownerName,
      city: trimmedCity,
      address: address.trim(),
      description: description.trim(),
      pgType,
      rules: houseRules.trim(),
      checkInTime: '12:00',
      checkOutTime: '10:00',
      amenities: amenities.split(',').map(item => item.trim()).filter(Boolean),
      latitude: null,
      longitude: null,
    });
    if (saved === false) {
      return;
    }
    setName('');
    setCity('');
    setAddress('');
    setDescription('');
    setShowAddForm(false);
  }

  return (
    <>
      {editing ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Edit {editing.name}</h2>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              aria-label="Close property editor"
              onClick={() => setEditing(null)}>
              <X size={13} />
            </button>
          </div>
          <form onSubmit={handleUpdate} className="auth-form">
            <div className="inline-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-name">Property Name</label>
                <input id="edit-prop-name" className="glass-input" value={editing.name}
                  onChange={event => updateEditing('name', event.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-city">City</label>
                <input id="edit-prop-city" className="glass-input" value={editing.city}
                  onChange={event => updateEditing('city', event.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-address">Address</label>
                <input id="edit-prop-address" className="glass-input" value={editing.address}
                  onChange={event => updateEditing('address', event.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-type">PG Type</label>
                <select id="edit-prop-type" className="glass-input" value={editing.pgType}
                  onChange={event => updateEditing('pgType', event.target.value as UpdatePropertyInput['pgType'])}>
                  <option value="boys">Boys</option>
                  <option value="girls">Girls</option>
                  <option value="co_living">Co-living</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-checkin">Check-in time</label>
                <input id="edit-prop-checkin" className="glass-input" type="time" value={editing.checkInTime}
                  onChange={event => updateEditing('checkInTime', event.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-checkout">Check-out time</label>
                <input id="edit-prop-checkout" className="glass-input" type="time" value={editing.checkOutTime}
                  onChange={event => updateEditing('checkOutTime', event.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-latitude">Latitude</label>
                <input id="edit-prop-latitude" className="glass-input" type="number" step="any"
                  value={editing.latitude ?? ''}
                  onChange={event => updateEditing('latitude', event.target.value === '' ? null : Number(event.target.value))} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-longitude">Longitude</label>
                <input id="edit-prop-longitude" className="glass-input" type="number" step="any"
                  value={editing.longitude ?? ''}
                  onChange={event => updateEditing('longitude', event.target.value === '' ? null : Number(event.target.value))} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-prop-amenities">Amenities</label>
                <input id="edit-prop-amenities" className="glass-input"
                  value={editing.amenities.join(', ')}
                  onChange={event => updateEditing('amenities', event.target.value.split(',').map(item => item.trim()).filter(Boolean))} />
              </div>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-prop-description">Description</label>
              <textarea id="edit-prop-description" className="glass-input" rows={3}
                value={editing.description}
                onChange={event => updateEditing('description', event.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-prop-rules">Rules &amp; regulations</label>
              <textarea id="edit-prop-rules" className="glass-input" rows={3}
                value={editing.rules}
                onChange={event => updateEditing('rules', event.target.value)} />
            </div>
            <div className="inline-form-actions">
              <button type="submit" className="primary-btn action-btn-sm">Save changes</button>
            </div>
          </form>
        </GlassCard>
      ) : null}

      {capabilities.canCreateProperty && showAddForm ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Add New PG Property</h2>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => setShowAddForm(false)}>
              <X size={13} />
            </button>
          </div>
          <div className="wizard-progress" aria-label="Add property progress">
            {[1, 2, 3].map(step => (
              <button
                type="button"
                key={step}
                className={propertyStep === step ? 'active' : ''}
                onClick={() => setPropertyStep(step)}>
                <span>{step}</span>
                {step === 1 ? 'Basic details' : step === 2 ? 'Rules & food' : 'Manager & photos'}
              </button>
            ))}
          </div>
          <form onSubmit={handleCreate} className="auth-form">
            {propertyStep === 1 ? (
              <div className="inline-form-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-name">Property Name *</label>
                  <input id="prop-name" className="glass-input" value={name}
                    onChange={e => setName(e.target.value)} placeholder="Annapurna Residency" required />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-type">PG Type *</label>
                  <select id="prop-type" className="glass-input" value={pgType}
                    onChange={event => setPgType(event.target.value as NewPropertyInput['pgType'])}>
                    <option value="boys">Boys</option>
                    <option value="girls">Girls</option>
                    <option value="co_living">Co-living</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-address">Property Address *</label>
                  <input id="prop-address" className="glass-input" value={address}
                    onChange={event => setAddress(event.target.value)} placeholder="Street address" required />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-city">City *</label>
                  <input id="prop-city" className="glass-input" value={city}
                    onChange={e => setCity(e.target.value)} placeholder="Bengaluru" required />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-pin">PIN code</label>
                  <input id="prop-pin" className="glass-input" inputMode="numeric" maxLength={6}
                    pattern="[0-9]{6}" value={pinCode}
                    onChange={event => setPinCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="560001" />
                </div>
              </div>
            ) : null}
            {propertyStep === 2 ? (
              <div className="inline-form-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-amenities">Amenities</label>
                  <input id="prop-amenities" className="glass-input" value={amenities}
                    onChange={event => setAmenities(event.target.value)}
                    placeholder="Wi-Fi, laundry, CCTV" />
                </div>
                <label className="inventory-checkbox">
                  <input type="checkbox" checked={foodAvailable}
                    onChange={event => setFoodAvailable(event.target.checked)} />
                  Food available
                </label>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-rules">House rules</label>
                  <textarea id="prop-rules" className="glass-input" rows={3}
                    value={houseRules} onChange={event => setHouseRules(event.target.value)} />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-notice">Notice period</label>
                  <input id="prop-notice" className="glass-input" value={noticePeriod}
                    onChange={event => setNoticePeriod(event.target.value)}
                    placeholder="30 days" />
                </div>
              </div>
            ) : null}
            {propertyStep === 3 ? (
              <div className="inline-form-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-manager">Manager name</label>
                  <input id="prop-manager" className="glass-input" value={managerName}
                    onChange={event => setManagerName(event.target.value)} />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-manager-phone">Manager phone</label>
                  <input id="prop-manager-phone" className="glass-input" inputMode="tel"
                    pattern="[6-9][0-9]{9}" maxLength={10} value={managerPhone}
                    onChange={event => setManagerPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876500112" />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-description">Description</label>
                  <textarea id="prop-description" className="glass-input" rows={3}
                    value={description} onChange={event => setDescription(event.target.value)} />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="prop-photos">Property photos</label>
                  <input id="prop-photos" className="glass-input" type="file" accept="image/*" multiple />
                </div>
              </div>
            ) : null}
            <div className="inline-form-actions">
              {propertyStep > 1 ? (
                <button type="button" className="glass-pill action-btn-sm"
                  onClick={() => setPropertyStep(propertyStep - 1)}>Back</button>
              ) : null}
              {propertyStep < 3 ? (
                <button type="button" className="primary-btn action-btn-sm"
                  disabled={!name.trim() || !address.trim() || (pinCode.length > 0 && pinCode.length !== 6)}
                  onClick={() => setPropertyStep(propertyStep + 1)}>Continue</button>
              ) : (
                <button type="submit" className="primary-btn action-btn-sm"
                  disabled={!name.trim() || !address.trim() || (pinCode.length > 0 && pinCode.length !== 6)}>
                  Save Property
                </button>
              )}
            </div>
          </form>
        </GlassCard>
      ) : null}

      <GlassCard className="glass-table-wrap">
        <div className="table-header-row">
          <h2 className="section-title">{capabilities.canArchiveProperties ? 'All PG Properties' : 'My PG Properties'}</h2>
          {capabilities.canCreateProperty && !showAddForm ? (
            <button
              type="button"
              className="primary-btn action-btn-sm btn-with-icon"
              onClick={() => setShowAddForm(true)}>
              <Plus size={13} />
              <span>Add Property</span>
            </button>
          ) : null}
        </div>
        {properties.length ? (
          <div className="property-card-grid">
            {properties.map(property => {
              const occupancy = property.totalBeds > 0
                ? Math.round((property.occupiedBeds / property.totalBeds) * 100)
                : 0;
              const emptyBeds = Math.max(0, property.totalBeds - property.occupiedBeds);
              return (
                <article className="property-work-card" key={property.id}>
                  <div className="property-card-cover" aria-hidden="true">
                    <Building2 size={28} />
                  </div>
                  <div className="property-card-body">
                    <div className="property-card-heading">
                      <div>
                        <h3>{property.name}</h3>
                        <p>{property.address}, {property.city}</p>
                      </div>
                      <StatusChip
                        status={property.status === 'active' ? 'paid' : 'dueSoon'}
                        label={property.status === 'active' ? 'Active' : 'Archived'}
                      />
                    </div>
                    <div className="property-card-meta">
                      <span>{property.pgType.replace('_', ' ')}</span>
                      <span>{property.totalBeds} beds</span>
                      <span>{emptyBeds} empty</span>
                    </div>
                    <div className="property-occupancy">
                      <div><span>Occupancy</span><strong>{occupancy}%</strong></div>
                      <div className="property-occupancy-track">
                        <span style={{ width: `${occupancy}%` }} />
                      </div>
                    </div>
                    {capabilities.canCreateProperty || capabilities.canArchiveProperties ? (
                      <div className="property-card-actions">
                        {capabilities.canCreateProperty ? (
                          <button
                            type="button"
                            className="glass-pill action-btn-sm"
                            onClick={() => {
                              setShowAddForm(false);
                              setEditing(property);
                            }}>
                            Edit
                          </button>
                        ) : null}
                        {capabilities.canArchiveProperties ? (
                          <button
                            type="button"
                            className={property.status === 'active' ? 'danger-btn action-btn-sm' : 'glass-pill action-btn-sm'}
                            onClick={() => {
                              if (property.status === 'active') {
                                if (property.occupiedBeds > 0) {
                                  window.alert(`Cannot deactivate ${property.name}: ${property.occupiedBeds} active tenant beds are still occupied.`);
                                  return;
                                }
                                if (!window.confirm(`Deactivate ${property.name}?`)) return;
                              }
                              void onToggleArchive(property.id);
                            }}>
                            {property.status === 'active' ? 'Deactivate' : 'Reactivate'}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state-card">
            <h3>No properties yet</h3>
            <p>Add your first property to start managing buildings and tenants.</p>
            {capabilities.canCreateProperty ? (
              <button type="button" className="primary-btn action-btn-sm" onClick={() => setShowAddForm(true)}>
                Add your first property
              </button>
            ) : null}
          </div>
        )}
      </GlassCard>
    </>
  );
}
