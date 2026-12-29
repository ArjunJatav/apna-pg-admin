'use client';

import React, { useState } from 'react';
import { BedDouble, Building2, DoorOpen, Layers3, Plus } from 'lucide-react';
import { BuildingForm, FloorForm } from '@/components/sections/inventory/BuildingForms';
import { RoomDetails } from '@/components/sections/inventory/RoomDetails';
import { RoomForm } from '@/components/sections/inventory/RoomForm';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { SelectField, toOptions } from '@/components/ui/Field';
import { FilterBar } from '@/components/ui/FilterBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatInr } from '@/lib/formatters';
import type { Bed, Building, Floor, Room } from '@/types/console';

const ROOM_FILTERS = [
  { value: 'all', label: 'All rooms' },
  { value: 'free', label: 'With a free bed' },
  { value: 'ac', label: 'AC' },
  { value: 'non_ac', label: 'Non-AC' },
] as const;

const BED_STATUSES = ['available', 'occupied', 'reserved', 'maintenance'] as const;

type OpenForm =
  | { kind: 'building'; building: Building | null }
  | { kind: 'floor'; floor: Floor | null }
  | { kind: 'room'; room: Room | null };

/** The layout of a property: buildings, floors, rooms and every bed. */
export function InventorySection({ can, all, save }: SectionProps): React.JSX.Element {
  const [propertyId, setPropertyId] = useState(all.properties[0]?.id ?? '');
  const [buildingId, setBuildingId] = useState('');
  const [floorId, setFloorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [filter, setFilter] = useState<(typeof ROOM_FILTERS)[number]['value']>('all');
  const [form, setForm] = useState<OpenForm | null>(null);
  const close = () => setForm(null);

  const property = all.properties.find(p => p.id === propertyId) ?? all.properties.at(0);
  if (!property) {
    return (
      <GlassCard className="inline-form-card">
        <h2 className="section-title">Buildings &amp; Beds</h2>
        <p className="cell-muted">Add a property first. Its floors, rooms and beds appear here.</p>
      </GlassCard>
    );
  }

  const canEdit = can.canManagePg && property.status === 'active';
  const buildings = all.buildings.filter(b => b.propertyId === property.id);
  const building = buildings.find(b => b.id === buildingId) ?? buildings.at(0);
  const floors = all.floors.filter(f => f.buildingId === building?.id);
  const floor = floors.find(f => f.id === floorId) ?? floors.at(0);
  const floorRooms = all.rooms.filter(r => r.floorId === floor?.id);
  const bedsOf = (id: string) => all.beds.filter(b => b.roomId === id);
  const rooms = floorRooms.filter(r => {
    if (filter === 'free') return bedsOf(r.id).some(b => b.status === 'available');
    return filter === 'all' || r.hasAc === (filter === 'ac');
  });
  const room = floorRooms.find(r => r.id === roomId);

  return (
    <>
      <GlassCard className="inline-form-card">
        <SelectField
          label="Property"
          value={property.id}
          onChange={id => {
            setPropertyId(id);
            close();
          }}
          options={toOptions(all.properties)}
        />
        <Picker
          label="Building"
          icon={Building2}
          items={buildings}
          selectedId={building?.id}
          onSelect={id => {
            setBuildingId(id);
            close();
          }}
        />
        <Picker
          label="Floor"
          icon={Layers3}
          items={floors}
          selectedId={floor?.id}
          onSelect={id => {
            setFloorId(id);
            close();
          }}
        />
        {canEdit ? (
          <div className="table-actions">
            {floor ? (
              <ActionButton
                variant="primary"
                onAction={() => setForm({ kind: 'room', room: null })}>
                <Plus size={13} /> Add rooms
              </ActionButton>
            ) : null}
            {building ? (
              <ActionButton onAction={() => setForm({ kind: 'floor', floor: null })}>
                <Plus size={13} /> Add floor
              </ActionButton>
            ) : null}
            <ActionButton onAction={() => setForm({ kind: 'building', building: null })}>
              <Plus size={13} /> Add building
            </ActionButton>
            {building ? (
              <ActionButton onAction={() => setForm({ kind: 'building', building })}>
                Edit {building.name}
              </ActionButton>
            ) : null}
            {floor ? (
              <ActionButton onAction={() => setForm({ kind: 'floor', floor })}>
                Edit {floor.name}
              </ActionButton>
            ) : null}
          </div>
        ) : null}
      </GlassCard>

      {form?.kind === 'building' ? (
        <BuildingForm
          key={form.building?.id ?? 'new'}
          propertyId={property.id}
          building={form.building}
          save={save}
          onClose={close}
        />
      ) : null}
      {form?.kind === 'floor' && building ? (
        <FloorForm
          key={form.floor?.id ?? 'new'}
          propertyId={property.id}
          buildingId={building.id}
          floor={form.floor}
          nextNumber={Math.max(-1, ...floors.map(f => f.floorNumber)) + 1}
          save={save}
          onClose={close}
        />
      ) : null}
      {form?.kind === 'room' && floor ? (
        <RoomForm
          key={form.room?.id ?? 'new'}
          propertyId={property.id}
          floor={floor}
          room={form.room}
          save={save}
          onClose={close}
        />
      ) : null}
      {room ? (
        <RoomDetails
          key={room.id}
          propertyId={property.id}
          room={room}
          beds={bedsOf(room.id)}
          tenants={all.tenants}
          canEdit={canEdit}
          save={save}
          onEdit={() => setForm({ kind: 'room', room })}
          onClose={() => setRoomId('')}
        />
      ) : null}

      <FilterBar label="Rooms" value={filter} options={ROOM_FILTERS} onChange={setFilter} />
      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">
            {[building?.name, floor?.name].filter(Boolean).join(' · ') || 'Rooms'}
          </h2>
          <div className="bed-legend">
            {BED_STATUSES.map(status => (
              <span key={status}>
                <i className={`inventory-bed-${status}`} /> {status}
              </span>
            ))}
          </div>
        </div>
        {rooms.length === 0 ? (
          <p className="empty-state">
            {!building && 'Add a building, then its floors and rooms.'}
            {building && !floor && 'Add a floor to this building.'}
            {floor && 'No rooms here.'}
          </p>
        ) : null}
        <div className="inventory-room-map">
          {rooms.map(r => (
            <RoomCard
              key={r.id}
              room={r}
              beds={bedsOf(r.id)}
              isActive={r.id === roomId}
              onClick={() => setRoomId(r.id === roomId ? '' : r.id)}
            />
          ))}
        </div>
      </GlassCard>
    </>
  );
}

interface PickerProps {
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  items: { id: string; name: string }[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

function Picker({
  label,
  icon: Icon,
  items,
  selectedId,
  onSelect,
}: PickerProps): React.JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <div className="inventory-floor-picker">
      <span className="inventory-picker-label">
        <Icon size={15} /> {label}
      </span>
      <div className="inventory-picker-options">
        {items.map(item => (
          <button
            type="button"
            key={item.id}
            aria-pressed={item.id === selectedId}
            className={`inventory-picker-chip ${item.id === selectedId ? 'active' : ''}`}
            onClick={() => onSelect(item.id)}>
            {item.name}
          </button>
        ))}
      </div>
    </div>
  );
}

interface RoomCardProps {
  room: Room;
  beds: Bed[];
  isActive: boolean;
  onClick: () => void;
}

function RoomCard({ room, beds, isActive, onClick }: RoomCardProps): React.JSX.Element {
  const free = beds.filter(b => b.status === 'available').length;
  return (
    <button
      type="button"
      aria-pressed={isActive}
      className={`inventory-room-card ${isActive ? 'active' : ''}`}
      onClick={onClick}>
      <div className="inventory-room-card-header">
        <span>
          <DoorOpen size={16} />
          Room {room.roomNumber}
        </span>
        <strong>{free ? `${free} free` : 'Full'}</strong>
      </div>
      <p className="inventory-room-meta">
        {beds.length} sharing · {room.bathroomType === 'attached' ? 'Attached' : 'Common'} bath
        {room.hasAc ? ' · AC' : ''} · {formatInr(room.monthlyRent)}
      </p>
      <div className="inventory-bed-grid">
        {beds.map(bed => (
          <span
            key={bed.id}
            className={`inventory-bed inventory-bed-${bed.status}`}
            title={`Bed ${bed.bedNumber}: ${bed.status}`}>
            <BedDouble size={15} />
            {bed.bedNumber}
          </span>
        ))}
      </div>
    </button>
  );
}
