'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewPropertyInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminProperty } from '@/types/admin';

interface PropertiesSectionProps {
  properties: AdminProperty[];
  ownerName: string;
  capabilities: RoleCapabilities;
  onToggleArchive: (id: string) => void;
  onAddProperty: (payload: NewPropertyInput) => void;
}

/** Manages PG property inventory with Super Admin governance and PG Owner property creation. */
export function PropertiesSection({
  properties,
  ownerName,
  capabilities,
  onToggleArchive,
  onAddProperty,
}: PropertiesSectionProps): React.JSX.Element {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [totalBeds, setTotalBeds] = useState('24');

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
  }, [capabilities.canArchiveProperties, onToggleArchive]);

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedCity = city.trim();
    const parsedBeds = Number.parseInt(totalBeds, 10);
    if (!trimmedName || !trimmedCity || Number.isNaN(parsedBeds) || parsedBeds <= 0) {
      return;
    }

    onAddProperty({
      name: trimmedName,
      ownerName,
      city: trimmedCity,
      totalBeds: parsedBeds,
      occupiedBeds: 0,
      monthlyRevenue: 0,
    });
    setName('');
    setCity('');
    setTotalBeds('24');
    setShowAddForm(false);
  }

  return (
    <>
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
                <label className="field-label" htmlFor="prop-beds">
                  Total Beds
                </label>
                <input
                  id="prop-beds"
                  type="number"
                  min={1}
                  className="glass-input"
                  value={totalBeds}
                  onChange={e => setTotalBeds(e.target.value)}
                  required
                />
              </div>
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
