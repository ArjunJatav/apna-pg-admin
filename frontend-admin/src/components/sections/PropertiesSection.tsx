'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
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
      rules: '',
      checkInTime: '12:00',
      checkOutTime: '10:00',
      amenities: [],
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
          <form onSubmit={handleCreate} className="auth-form">
            <div className="inline-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="prop-name">
                  Property Name
                </label>
                <input
                  id="prop-name"
                  className="glass-input"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Annapurna Residency"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="prop-city">
                  City
                </label>
                <input
                  id="prop-city"
                  className="glass-input"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="prop-address">
                  Property Address
                </label>
                <input
                  id="prop-address"
                  className="glass-input"
                  value={address}
                  onChange={event => setAddress(event.target.value)}
                  placeholder="Street address"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="prop-type">
                  PG Type
                </label>
                <select
                  id="prop-type"
                  className="glass-input"
                  value={pgType}
                  onChange={event => setPgType(event.target.value as NewPropertyInput['pgType'])}>
                  <option value="boys">Boys</option>
                  <option value="girls">Girls</option>
                  <option value="co_living">Co-living</option>
                </select>
              </div>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="prop-description">
                Description
              </label>
              <textarea
                id="prop-description"
                className="glass-input"
                value={description}
                onChange={event => setDescription(event.target.value)}
                rows={3}
              />
            </div>
            <div className="inline-form-actions">
              <button type="submit" className="primary-btn action-btn-sm">
                Save Property
              </button>
            </div>
          </form>
        </GlassCard>
      ) : null}

      <DataTable
        title={capabilities.canArchiveProperties ? 'All PG Properties' : 'My PG Properties'}
        rows={properties}
        columns={columns}
        getRowKey={p => p.id}
        headerAction={
          capabilities.canCreateProperty && !showAddForm ? (
            <button
              type="button"
              className="primary-btn action-btn-sm btn-with-icon"
              onClick={() => setShowAddForm(true)}>
              <Plus size={13} />
              <span>Add Property</span>
            </button>
          ) : null
        }
        emptyMessage="No PG properties match your search."
      />
    </>
  );
}
