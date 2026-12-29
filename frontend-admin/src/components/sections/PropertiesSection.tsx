'use client';

import React, { useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { toList, toLabel } from '@/lib/formatters';
import * as owner from '@/services/ownerService';
import * as platform from '@/services/platformService';
import type { PgType, Property } from '@/types/console';

const PG_TYPES: { value: PgType; label: string }[] = [
  { value: 'boys', label: 'Boys' },
  { value: 'girls', label: 'Girls' },
  { value: 'co_living', label: 'Co-living' },
];

/** Lists properties. Owners add and edit them; senior admins can archive any. */
export function PropertiesSection({ user, can, data, save }: SectionProps): React.JSX.Element {
  const [editing, setEditing] = useState<Property | 'new' | null>(null);

  const setStatus = (property: Property) => {
    const status = property.status === 'active' ? 'archived' : 'active';
    const change = user.role === 'super_admin' ? platform : owner;
    return save(() => change.setPropertyStatus(property.id, status));
  };

  return (
    <>
      {editing ? (
        <PropertyForm
          key={editing === 'new' ? 'new' : editing.id}
          property={editing === 'new' ? null : editing}
          save={save}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <GlassCard className="glass-table-wrap">
        <div className="table-header-row">
          <h2 className="section-title">Properties</h2>
          {can.canManagePg ? (
            <ActionButton variant="primary" onAction={() => setEditing('new')}>
              <Plus size={13} /> Add property
            </ActionButton>
          ) : null}
        </div>
        {data.properties.length === 0 ? (
          <p className="empty-state">
            {can.canManagePg ? 'No properties yet. Add your first one.' : 'No properties found.'}
          </p>
        ) : null}
        <div className="property-card-grid">
          {data.properties.map(property => (
            <PropertyCard
              key={property.id}
              property={property}
              showOwner={user.role === 'super_admin'}>
              {can.canManagePg && property.status === 'active' ? (
                <ActionButton onAction={() => setEditing(property)}>Edit</ActionButton>
              ) : null}
              {can.canArchiveProperties ? (
                <ActionButton
                  variant={property.status === 'active' ? 'danger' : 'plain'}
                  confirm={
                    property.status === 'active'
                      ? `Archive ${property.name}? It becomes read-only until you restore it.`
                      : undefined
                  }
                  success={
                    property.status === 'active' ? 'Property archived.' : 'Property restored.'
                  }
                  onAction={() => setStatus(property)}>
                  {property.status === 'active' ? 'Archive' : 'Restore'}
                </ActionButton>
              ) : null}
            </PropertyCard>
          ))}
        </div>
      </GlassCard>
    </>
  );
}

interface PropertyCardProps {
  property: Property;
  showOwner: boolean;
  /** Buttons. */
  children: React.ReactNode;
}

function PropertyCard({ property, showOwner, children }: PropertyCardProps): React.JSX.Element {
  const { totalBeds, occupiedBeds } = property;
  const occupancy = totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  return (
    <article className="property-work-card">
      <div className="property-card-cover" aria-hidden="true">
        <Building2 size={28} />
      </div>
      <div className="property-card-body">
        <div className="property-card-heading">
          <div>
            <h3>{property.name}</h3>
            <p>
              {property.address}, {property.city} {property.pincode}
            </p>
            {showOwner ? <p>Owner: {property.ownerName}</p> : null}
          </div>
          <StatusChip status={property.status} />
        </div>
        <div className="property-card-meta">
          <span>{toLabel(property.pgType)}</span>
          <span>{totalBeds} beds</span>
          <span>{totalBeds - occupiedBeds} not occupied</span>
        </div>
        <div className="property-occupancy">
          <div>
            <span>Occupancy</span>
            <strong>{occupancy}%</strong>
          </div>
          <div className="property-occupancy-track">
            <span style={{ width: `${occupancy}%` }} />
          </div>
        </div>
        <div className="property-card-actions">{children}</div>
      </div>
    </article>
  );
}

interface PropertyFormProps extends Pick<SectionProps, 'save'> {
  /** Null adds a new property. */
  property: Property | null;
  onClose: () => void;
}

const toCoordinate = (text: string) => (text.trim() ? Number(text) : null);

function PropertyForm({ property, save, onClose }: PropertyFormProps): React.JSX.Element {
  const [form, setForm] = useState({
    name: property?.name ?? '',
    address: property?.address ?? '',
    city: property?.city ?? '',
    pincode: property?.pincode ?? '',
    description: property?.description ?? '',
    pgType: property?.pgType ?? ('co_living' as PgType),
    rules: property?.rules ?? '',
    checkInTime: property?.checkInTime ?? '12:00',
    checkOutTime: property?.checkOutTime ?? '10:00',
    amenities: property?.amenities.join(', ') ?? '',
    latitude: property?.latitude?.toString() ?? '',
    longitude: property?.longitude?.toString() ?? '',
  });
  const change = (values: Partial<typeof form>) => setForm(current => ({ ...current, ...values }));

  const submit = () =>
    save(() => {
      const input = {
        ...form,
        amenities: toList(form.amenities),
        latitude: toCoordinate(form.latitude),
        longitude: toCoordinate(form.longitude),
      };
      return property ? owner.updateProperty(property.id, input) : owner.createProperty(input);
    });

  return (
    <FormCard
      title={property ? `Edit ${property.name}` : 'Add a property'}
      submitLabel={property ? 'Save changes' : 'Add property'}
      success={property ? 'Property updated.' : 'Property added. Next, add its floors and rooms.'}
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField label="Name" value={form.name} onChange={name => change({ name })} required />
        <SelectField
          label="PG type"
          value={form.pgType}
          onChange={pgType => change({ pgType })}
          options={PG_TYPES}
        />
        <TextField
          label="Address"
          value={form.address}
          onChange={address => change({ address })}
          minLength={5}
          required
        />
        <TextField label="City" value={form.city} onChange={city => change({ city })} required />
        <TextField
          label="PIN code"
          value={form.pincode}
          onChange={pincode => change({ pincode })}
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          title="6 digits"
          required
        />
        <TextField
          label="Amenities"
          hint="Separate with commas"
          value={form.amenities}
          onChange={amenities => change({ amenities })}
          placeholder="Wi-Fi, Laundry, CCTV"
        />
        <TextField
          label="Check-in time"
          type="time"
          value={form.checkInTime}
          onChange={checkInTime => change({ checkInTime })}
          required
        />
        <TextField
          label="Check-out time"
          type="time"
          value={form.checkOutTime}
          onChange={checkOutTime => change({ checkOutTime })}
          required
        />
        <TextField
          label="Latitude (optional)"
          type="number"
          step="any"
          min={-90}
          max={90}
          value={form.latitude}
          onChange={latitude => change({ latitude })}
        />
        <TextField
          label="Longitude (optional)"
          type="number"
          step="any"
          min={-180}
          max={180}
          value={form.longitude}
          onChange={longitude => change({ longitude })}
        />
      </div>
      <TextAreaField
        label="Description"
        value={form.description}
        onChange={description => change({ description })}
      />
      <TextAreaField label="House rules" value={form.rules} onChange={rules => change({ rules })} />
    </FormCard>
  );
}
