'use client';

import React, { useMemo, useState } from 'react';
import { BedDouble, Building2, DoorOpen, Layers3, Plus } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import type {
  NewBedInput,
  NewBuildingInput,
  NewFloorInput,
  NewRoomInput,
  UpdateBedInput,
  UpdateBuildingInput,
  UpdateFloorInput,
  UpdateRoomInput,
} from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { ROOM_BED_CAPACITY } from '@/domain/inventory';
import { formatInr } from '@/lib/formatters';
import type { AdminDataset } from '@/types/admin';

interface InventorySectionProps {
  dataset: AdminDataset;
  capabilities: RoleCapabilities;
  onAddBuilding: (payload: NewBuildingInput) => void | Promise<boolean>;
  onUpdateBuilding: (payload: UpdateBuildingInput) => void | Promise<boolean>;
  onAddFloor: (payload: NewFloorInput) => void | Promise<boolean>;
  onUpdateFloor: (payload: UpdateFloorInput) => void | Promise<boolean>;
  onAddRoom: (payload: NewRoomInput) => void | Promise<boolean>;
  onUpdateRoom: (payload: UpdateRoomInput) => void | Promise<boolean>;
  onAddBed: (payload: NewBedInput) => void | Promise<boolean>;
  onUpdateBed: (payload: UpdateBedInput) => void | Promise<boolean>;
}

/** Provides owner-scoped building, floor, room and bed inventory controls. */
export function InventorySection({
  dataset,
  capabilities,
  onAddBuilding,
  onUpdateBuilding,
  onAddFloor,
  onUpdateFloor,
  onAddRoom,
  onUpdateRoom,
  onAddBed,
  onUpdateBed,
}: InventorySectionProps): React.JSX.Element {
  const [propertyId, setPropertyId] = useState(dataset.properties[0]?.id ?? '');
  const [buildingId, setBuildingId] = useState('');
  const [floorId, setFloorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [floorName, setFloorName] = useState('');
  const [floorNumber, setFloorNumber] = useState('0');
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState<NewRoomInput['roomType']>('double');
  const [bathroomType, setBathroomType] = useState<NewRoomInput['bathroomType']>('common');
  const [hasAc, setHasAc] = useState(false);
  const [roomRent, setRoomRent] = useState('8500');
  const [bedNumber, setBedNumber] = useState('');
  const [bedRent, setBedRent] = useState('8500');
  const [buildingEdit, setBuildingEdit] = useState<UpdateBuildingInput | null>(null);
  const [floorEdit, setFloorEdit] = useState<UpdateFloorInput | null>(null);
  const [roomEdit, setRoomEdit] = useState<UpdateRoomInput | null>(null);
  const [bedEdit, setBedEdit] = useState<UpdateBedInput | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkStartRoom, setBulkStartRoom] = useState('101');
  const [bulkRoomCount, setBulkRoomCount] = useState('5');
  const [roomFilter, setRoomFilter] = useState<'all' | 'empty' | 'ac' | 'non_ac'>('all');
  const [rentFilter, setRentFilter] = useState<'all' | 'under_7000' | '7000_9000' | 'over_9000'>('all');

  const propertyBuildings = useMemo(
    () => dataset.buildings.filter(building => building.propertyId === propertyId),
    [dataset.buildings, propertyId],
  );
  const selectedBuilding =
    propertyBuildings.find(building => building.id === buildingId) ?? propertyBuildings[0];
  const buildingFloors = dataset.floors.filter(floor => floor.buildingId === selectedBuilding?.id);
  const selectedFloor = buildingFloors.find(floor => floor.id === floorId) ?? buildingFloors[0];
  const floorRooms = dataset.rooms.filter(room => room.floorId === selectedFloor?.id);
  const selectedRoom = floorRooms.find(room => room.id === roomId) ?? floorRooms[0];
  const roomBeds = dataset.beds.filter(bed => bed.roomId === selectedRoom?.id);
  const filteredFloorRooms = floorRooms.filter(room => {
    if (roomFilter === 'ac' && !room.hasAc) return false;
    if (roomFilter === 'non_ac' && room.hasAc) return false;
    if (roomFilter === 'empty') {
      const hasOccupiedBed = dataset.beds.some(bed =>
        bed.roomId === room.id && bed.status === 'occupied');
      if (hasOccupiedBed) return false;
    }
    if (rentFilter === 'under_7000' && room.monthlyRent >= 7000) return false;
    if (rentFilter === '7000_9000' && (room.monthlyRent < 7000 || room.monthlyRent > 9000)) return false;
    if (rentFilter === 'over_9000' && room.monthlyRent <= 9000) return false;
    return true;
  });

  function submit(
    event: React.FormEvent<HTMLFormElement>,
    callback: () => void | boolean | Promise<boolean | void>,
  ) {
    event.preventDefault();
    return callback();
  }

  if (!dataset.properties.length) {
    return (
      <GlassCard className="glass-table-wrap">
        <h2 className="section-title">Inventory</h2>
        <p className="cell-muted">Add a property before creating buildings and beds.</p>
      </GlassCard>
    );
  }

  return (
    <div className="inventory-section">
      <GlassCard className="inline-form-card">
        <div className="field-group">
          <label className="field-label" htmlFor="inventory-property">
            Property
          </label>
          <select
            id="inventory-property"
            className="glass-input"
            value={propertyId}
            onChange={event => {
              setPropertyId(event.target.value);
              setBuildingId('');
              setFloorId('');
              setRoomId('');
              setBuildingEdit(null);
              setFloorEdit(null);
              setRoomEdit(null);
              setBedEdit(null);
            }}>
            {dataset.properties.map(property => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </select>
        </div>
      </GlassCard>

      <GlassCard className="inventory-layout-card">
        <div className="inventory-layout-header">
          <div>
            <p className="section-eyebrow">Property arrangement</p>
            <h2 className="section-title">
              {dataset.properties.find(property => property.id === propertyId)?.name ?? 'Property'}
              {' > '}{selectedBuilding?.name ?? 'Building'}
              {' > '}{selectedFloor?.name ?? 'Floor'}
              {selectedRoom ? ` > Room ${selectedRoom.roomNumber}` : ''}
            </h2>
          </div>
          {selectedFloor ? (
            <div className="inventory-layout-summary" aria-label="Selected floor summary">
              <span><DoorOpen size={15} /> {floorRooms.length} rooms</span>
              <span>
                <BedDouble size={15} /> {roomBeds.length} beds in selected room
              </span>
            </div>
          ) : null}
        </div>

        {selectedBuilding ? (
          <div className="inventory-floor-picker">
            <span className="inventory-picker-label"><Building2 size={15} /> Building</span>
            <div className="inventory-picker-options">
              {propertyBuildings.map(building => (
                <button
                  type="button"
                  key={building.id}
                  className={`inventory-picker-chip ${building.id === selectedBuilding.id ? 'active' : ''}`}
                  onClick={() => {
                    setBuildingId(building.id);
                    setFloorId('');
                    setRoomId('');
                    setBuildingEdit(null);
                    setFloorEdit(null);
                    setRoomEdit(null);
                    setBedEdit(null);
                  }}>
                  {building.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {buildingFloors.length ? (
          <div className="inventory-floor-picker">
            <span className="inventory-picker-label"><Layers3 size={15} /> Floor</span>
            <div className="inventory-picker-options">
              {buildingFloors.map(floor => (
                <button
                  type="button"
                  key={floor.id}
                  className={`inventory-picker-chip ${floor.id === selectedFloor?.id ? 'active' : ''}`}
                  onClick={() => {
                    setFloorId(floor.id);
                    setRoomId('');
                    setFloorEdit(null);
                    setRoomEdit(null);
                    setBedEdit(null);
                  }}>
                  {floor.name}
                  <span>Level {floor.floorNumber}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {selectedFloor ? (
          floorRooms.length ? (
            <div className="inventory-room-map">
              {floorRooms.map(room => {
                const beds = dataset.beds.filter(bed => bed.roomId === room.id);
                const occupiedCount = beds.filter(bed => bed.status === 'occupied').length;
                const availableCount = beds.filter(bed => bed.status === 'available').length;
                const isSelected = room.id === selectedRoom?.id;
                return (
                  <button
                    type="button"
                    key={room.id}
                    className={`inventory-room-card ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setRoomId(room.id);
                      setRoomEdit(null);
                      setBedEdit(null);
                    }}
                    aria-label={`View room ${room.roomNumber}`}>
                    <div className="inventory-room-card-header">
                      <span>
                        <DoorOpen size={16} />
                        Room {room.roomNumber}
                      </span>
                      <strong>{occupiedCount}/{beds.length}</strong>
                    </div>
                    <p className="inventory-room-meta">
                      {room.roomType === 'four' ? '4 sharing' : `${room.roomType} sharing`}
                      {' · '}{room.bathroomType === 'attached' ? 'Attached bath' : 'Common bath'}
                      {room.hasAc ? ' · AC' : ''}
                    </p>
                    <div className="inventory-bed-grid" style={{ '--bed-columns': String(Math.min(beds.length, 4)) } as React.CSSProperties}>
                      {beds.map(bed => (
                        <span
                          key={bed.id}
                          className={`inventory-bed inventory-bed-${bed.status}`}
                          title={`Bed ${bed.bedNumber}: ${bed.status}`}>
                          <BedDouble size={15} />
                          <span>{bed.bedNumber}</span>
                        </span>
                      ))}
                    </div>
                    <div className="inventory-room-card-footer">
                      <span><i className="inventory-status-dot occupied" /> {occupiedCount} occupied</span>
                      <span><i className="inventory-status-dot available" /> {availableCount} available</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inventory-empty-map">No rooms have been arranged on this floor yet.</div>
          )
        ) : (
          <div className="inventory-empty-map">Add a floor to start arranging rooms and beds.</div>
        )}
      </GlassCard>

      <div className="inventory-grid">
        <GlassCard className="inline-form-card">
          <h2 className="section-title">Buildings</h2>
          {propertyBuildings.map(building => (
            <button
              type="button"
              key={building.id}
              className={`inventory-option ${building.id === selectedBuilding?.id ? 'active' : ''}`}
              onClick={() => {
                setBuildingId(building.id);
                setFloorId('');
                setRoomId('');
                setBuildingEdit(null);
                setFloorEdit(null);
                setRoomEdit(null);
                setBedEdit(null);
              }}>
              <span>{building.name}</span>
              <span className="cell-muted">
                {dataset.floors.filter(floor => floor.buildingId === building.id).length} floors
              </span>
            </button>
          ))}
          {!propertyBuildings.length ? <p className="cell-muted">No buildings yet.</p> : null}
          {capabilities.canManageInventory && selectedBuilding ? (
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() =>
                setBuildingEdit({
                  id: selectedBuilding.id,
                  name: selectedBuilding.name,
                  notes: selectedBuilding.notes,
                })}>
              Edit selected building
            </button>
          ) : null}
          {buildingEdit ? (
            <form
              className="inventory-add-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const saved = await onUpdateBuilding(buildingEdit);
                  if (saved !== false) setBuildingEdit(null);
                  return saved;
                })}>
              <input
                className="glass-input"
                aria-label="Building name"
                value={buildingEdit.name}
                onChange={event => setBuildingEdit({ ...buildingEdit, name: event.target.value })}
                required
              />
              <input
                className="glass-input"
                aria-label="Building notes"
                placeholder="Building notes"
                value={buildingEdit.notes}
                onChange={event => setBuildingEdit({ ...buildingEdit, notes: event.target.value })}
              />
              <button type="submit" className="primary-btn action-btn-sm">Save</button>
            </form>
          ) : null}
          {capabilities.canManageInventory ? (
            <form
              className="inventory-create-card"
              onSubmit={event =>
                void submit(event, () => {
                  const name = buildingName.trim();
                  if (!name) return false;
                  const payload: NewBuildingInput = { propertyId, name, notes: '' };
                  return Promise.resolve(onAddBuilding(payload)).then(saved => {
                    if (saved !== false) {
                      setBuildingName('');
                      setBuildingId('');
                    }
                    return saved;
                  });
                })}>
              <div className="inventory-create-card-header">
                <div>
                  <p className="section-eyebrow">New building</p>
                  <h3>Add Building</h3>
                </div>
                <span className="inventory-create-icon"><Building2 size={18} /></span>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="building-name">Building name</label>
                <input
                  id="building-name"
                  className="glass-input"
                  value={buildingName}
                  onChange={event => setBuildingName(event.target.value)}
                  placeholder="e.g. Building A"
                  required
                />
              </div>
              <button type="submit" className="primary-btn action-btn-lg btn-with-icon">
                <Plus size={15} /> Add building
              </button>
            </form>
          ) : null}
        </GlassCard>

        <GlassCard className="inline-form-card">
          <h2 className="section-title">Floors</h2>
          {buildingFloors.map(floor => (
            <button
              type="button"
              key={floor.id}
              className={`inventory-option ${floor.id === selectedFloor?.id ? 'active' : ''}`}
              onClick={() => {
                setFloorId(floor.id);
                setRoomId('');
                setFloorEdit(null);
                setRoomEdit(null);
                setBedEdit(null);
              }}>
              <span>{floor.name}</span>
              <span className="cell-muted">Level {floor.floorNumber}</span>
            </button>
          ))}
          {!buildingFloors.length ? <p className="cell-muted">Select or add a building.</p> : null}
          {capabilities.canManageInventory && selectedFloor ? (
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() =>
                setFloorEdit({
                  id: selectedFloor.id,
                  floorNumber: selectedFloor.floorNumber,
                  name: selectedFloor.name,
                })}>
              Edit selected floor
            </button>
          ) : null}
          {floorEdit ? (
            <form
              className="inventory-add-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const saved = await onUpdateFloor(floorEdit);
                  if (saved !== false) setFloorEdit(null);
                  return saved;
                })}>
              <input
                className="glass-input"
                type="number"
                aria-label="Floor number"
                value={floorEdit.floorNumber}
                onChange={event =>
                  setFloorEdit({ ...floorEdit, floorNumber: Number(event.target.value) })
                }
                required
              />
              <input
                className="glass-input"
                aria-label="Floor name"
                value={floorEdit.name}
                onChange={event => setFloorEdit({ ...floorEdit, name: event.target.value })}
                required
              />
              <button type="submit" className="primary-btn action-btn-sm">Save</button>
            </form>
          ) : null}
          {capabilities.canManageInventory && selectedBuilding ? (
            <form
              className="inventory-add-form inventory-create-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const payload: NewFloorInput = {
                    buildingId: selectedBuilding.id,
                    floorNumber: Number(floorNumber),
                    name: floorName.trim() || `Floor ${floorNumber}`,
                  };
                  const saved = await onAddFloor(payload);
                  if (saved !== false) {
                    setFloorName('');
                    setFloorNumber(String(Number(floorNumber) + 1));
                    setFloorId('');
                  }
                  return saved;
                })}>
              <input
                className="glass-input"
                type="number"
                value={floorNumber}
                onChange={event => setFloorNumber(event.target.value)}
                aria-label="Floor number"
                required
              />
              <input
                className="glass-input"
                value={floorName}
                onChange={event => setFloorName(event.target.value)}
                placeholder="Floor name"
                aria-label="Floor name"
              />
              <button type="submit" className="primary-btn action-btn-sm btn-with-icon">
                <Plus size={13} /> Add
              </button>
            </form>
          ) : null}
        </GlassCard>

        <GlassCard className="inline-form-card">
          <h2 className="section-title">Rooms</h2>
          <div className="section-filter-bar" aria-label="Room filters">
            <select
              className="glass-input"
              aria-label="Room availability filter"
              value={roomFilter}
              onChange={event => setRoomFilter(event.target.value as typeof roomFilter)}>
              <option value="all">All rooms</option>
              <option value="empty">Empty rooms</option>
              <option value="ac">AC rooms</option>
              <option value="non_ac">Non-AC rooms</option>
            </select>
            <select
              className="glass-input"
              aria-label="Room rent filter"
              value={rentFilter}
              onChange={event => setRentFilter(event.target.value as typeof rentFilter)}>
              <option value="all">All rent ranges</option>
              <option value="under_7000">Under ₹7,000</option>
              <option value="7000_9000">₹7,000–₹9,000</option>
              <option value="over_9000">Over ₹9,000</option>
            </select>
          </div>
          {filteredFloorRooms.map(room => {
            const count = dataset.beds.filter(bed => bed.roomId === room.id).length;
            return (
              <button
                type="button"
                key={room.id}
                className={`inventory-option ${room.id === selectedRoom?.id ? 'active' : ''}`}
                onClick={() => {
                  setRoomId(room.id);
                  setRoomEdit(null);
                  setBedEdit(null);
                }}>
                <span>Room {room.roomNumber}</span>
                <span className="cell-muted">
                  {count} beds · {formatInr(room.monthlyRent)}
                </span>
              </button>
            );
          })}
          {!filteredFloorRooms.length ? (
            <p className="cell-muted">No rooms match these filters.</p>
          ) : null}
          {capabilities.canManageInventory && selectedRoom ? (
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() =>
                setRoomEdit({
                  id: selectedRoom.id,
                  roomNumber: selectedRoom.roomNumber,
                  roomType: selectedRoom.roomType,
                  bathroomType: selectedRoom.bathroomType,
                  hasAc: selectedRoom.hasAc,
                  monthlyRent: selectedRoom.monthlyRent,
                  amenities: selectedRoom.amenities,
                })}>
              Edit selected room
            </button>
          ) : null}
          {roomEdit ? (
            <form
              className="inventory-add-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const saved = await onUpdateRoom(roomEdit);
                  if (saved !== false) setRoomEdit(null);
                  return saved;
                })}>
              <input
                className="glass-input"
                aria-label="Edit room number"
                value={roomEdit.roomNumber}
                onChange={event => setRoomEdit({ ...roomEdit, roomNumber: event.target.value })}
                required
              />
              <select
                className="glass-input"
                aria-label="Edit room sharing type"
                value={roomEdit.roomType}
                onChange={event =>
                  setRoomEdit({ ...roomEdit, roomType: event.target.value as NewRoomInput['roomType'] })
                }>
                <option value="single" disabled={roomBeds.length > ROOM_BED_CAPACITY.single}>Single</option>
                <option value="double" disabled={roomBeds.length > ROOM_BED_CAPACITY.double}>Double</option>
                <option value="triple" disabled={roomBeds.length > ROOM_BED_CAPACITY.triple}>Triple</option>
                <option value="four" disabled={roomBeds.length > ROOM_BED_CAPACITY.four}>Four sharing</option>
              </select>
              <select
                className="glass-input"
                aria-label="Edit bathroom type"
                value={roomEdit.bathroomType}
                onChange={event =>
                  setRoomEdit({ ...roomEdit, bathroomType: event.target.value as NewRoomInput['bathroomType'] })
                }>
                <option value="common">Common bathroom</option>
                <option value="attached">Attached bathroom</option>
              </select>
              <input
                className="glass-input"
                type="number"
                min="0"
                aria-label="Edit room rent"
                value={roomEdit.monthlyRent}
                onChange={event => setRoomEdit({ ...roomEdit, monthlyRent: Number(event.target.value) })}
                required
              />
              <label className="inventory-checkbox">
                <input
                  type="checkbox"
                  checked={roomEdit.hasAc}
                  onChange={event => setRoomEdit({ ...roomEdit, hasAc: event.target.checked })}
                />
                AC
              </label>
              <input
                className="glass-input"
                aria-label="Room amenities, comma separated"
                placeholder="Amenities, comma separated"
                value={roomEdit.amenities.join(', ')}
                onChange={event =>
                  setRoomEdit({
                    ...roomEdit,
                    amenities: event.target.value.split(',').map(item => item.trim()).filter(Boolean),
                  })
                }
              />
              <button type="submit" className="primary-btn action-btn-sm">Save</button>
            </form>
          ) : null}
          {capabilities.canManageInventory && selectedFloor ? (
            <form
              className="inventory-create-card room-create-card"
              onSubmit={event =>
                void submit(event, async () => {
                  const parsedRent = Number(roomRent);
                  if (!roomNumber.trim() || !Number.isFinite(parsedRent) || parsedRent < 0) {
                    return false;
                  }
                  const payload: NewRoomInput = {
                    floorId: selectedFloor.id,
                    roomNumber: roomNumber.trim(),
                    roomType,
                    bathroomType,
                    hasAc,
                    monthlyRent: parsedRent,
                    amenities: [],
                  };
                  const saved = await onAddRoom(payload);
                  if (saved !== false) {
                    setRoomNumber('');
                    setRoomId('');
                  }
                  return saved;
                })}>
              <div className="inventory-create-card-header">
                <div>
                  <p className="section-eyebrow">New room</p>
                  <h3>Add Room</h3>
                </div>
                <span className="inventory-create-icon"><DoorOpen size={18} /></span>
              </div>
              <div className="room-create-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="room-number">Room number</label>
                  <input
                    id="room-number"
                    className="glass-input"
                    value={roomNumber}
                    onChange={event => setRoomNumber(event.target.value)}
                    placeholder="e.g. 101"
                    required
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="room-rent">Rent per bed</label>
                  <input
                    id="room-rent"
                    className="glass-input"
                    type="number"
                    min="0"
                    value={roomRent}
                    onChange={event => setRoomRent(event.target.value)}
                    placeholder="₹8,500"
                    required
                  />
                </div>
              </div>
              <fieldset className="room-option-group">
                <legend>Sharing</legend>
                <div className="room-option-grid">
                  {(['single', 'double', 'triple', 'four'] as const).map(option => (
                    <button
                      type="button"
                      key={option}
                      className={`room-option ${roomType === option ? 'active' : ''}`}
                      onClick={() => setRoomType(option)}>
                      <strong>{ROOM_BED_CAPACITY[option]}</strong>
                      <span>{option === 'single' ? 'Single' : option === 'double' ? 'Double' : option === 'triple' ? 'Triple' : 'Four sharing'}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="room-option-group">
                <legend>Room features</legend>
                <div className="room-feature-grid">
                  <button
                    type="button"
                    className={`room-feature ${bathroomType === 'attached' ? 'active' : ''}`}
                    onClick={() => setBathroomType(bathroomType === 'attached' ? 'common' : 'attached')}>
                    Attached bathroom
                  </button>
                  <button
                    type="button"
                    className={`room-feature ${hasAc ? 'active' : ''}`}
                    onClick={() => setHasAc(value => !value)}>
                    Air conditioned
                  </button>
                </div>
              </fieldset>
              <div className="room-create-preview">
                <div>
                  <span>Bed preview</span>
                  <strong>{ROOM_BED_CAPACITY[roomType]} available beds</strong>
                </div>
                <span>{formatInr(Number(roomRent) || 0)} per bed</span>
              </div>
              <button type="submit" className="primary-btn action-btn-lg btn-with-icon">
                <Plus size={15} /> Add room
              </button>
            </form>
          ) : null}
          {capabilities.canManageInventory && selectedFloor ? (
            <>
              <button
                type="button"
                className="glass-pill action-btn-sm"
                onClick={() => setBulkOpen(value => !value)}>
                {bulkOpen ? 'Close bulk add' : 'Bulk add rooms'}
              </button>
              {bulkOpen ? (
                <form
                  className="inventory-add-form inventory-create-form"
                  onSubmit={event =>
                    void submit(event, async () => {
                      const start = Number(bulkStartRoom);
                      const count = Number(bulkRoomCount);
                      if (!Number.isInteger(start) || !Number.isInteger(count) || count < 1 || count > 100) return false;
                      for (let index = 0; index < count; index += 1) {
                        const saved = await onAddRoom({
                          floorId: selectedFloor.id,
                          roomNumber: String(start + index),
                          roomType,
                          bathroomType,
                          hasAc,
                          monthlyRent: Number(roomRent),
                          amenities: [],
                        });
                        if (saved === false) return false;
                      }
                      setBulkOpen(false);
                      return true;
                    })}>
                  <input
                    className="glass-input"
                    type="number"
                    min="1"
                    value={bulkStartRoom}
                    onChange={event => setBulkStartRoom(event.target.value)}
                    aria-label="Starting room number"
                    required
                  />
                  <input
                    className="glass-input"
                    type="number"
                    min="1"
                    max="100"
                    value={bulkRoomCount}
                    onChange={event => setBulkRoomCount(event.target.value)}
                    aria-label="Number of rooms"
                    required
                  />
                  <p className="inventory-room-bed-note">
                    Preview: {bulkRoomCount} rooms starting at {bulkStartRoom},
                    {' '}{ROOM_BED_CAPACITY[roomType]} beds per room.
                  </p>
                  <button type="submit" className="primary-btn action-btn-sm">Add rooms</button>
                </form>
              ) : null}
            </>
          ) : null}
        </GlassCard>

        <GlassCard className="inline-form-card">
          <h2 className="section-title">Beds</h2>
          {roomBeds.map(bed => {
            const isAssigned = dataset.tenants.some(
              tenant => tenant.bedId === bed.id && tenant.status !== 'inactive',
            );
            return (
              <div className="inventory-option" key={bed.id}>
                <span>Bed {bed.bedNumber}</span>
                <span className="cell-muted">
                  {bed.status.replace('_', ' ')} · {formatInr(bed.monthlyRent)}
                </span>
                {capabilities.canManageInventory && !isAssigned ? (
                  <button
                    type="button"
                    className="glass-pill action-btn-sm"
                    onClick={() =>
                      setBedEdit({
                        id: bed.id,
                        monthlyRent: bed.monthlyRent,
                        status: bed.status === 'maintenance' ? 'maintenance' : 'available',
                      })}>
                    Edit
                  </button>
                ) : null}
              </div>
            );
          })}
          {!roomBeds.length ? <p className="cell-muted">Select or add a room.</p> : null}
          {bedEdit ? (
            <form
              className="inventory-add-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const saved = await onUpdateBed(bedEdit);
                  if (saved !== false) setBedEdit(null);
                  return saved;
                })}>
              <input
                className="glass-input"
                type="number"
                min="0"
                aria-label="Edit bed rent"
                value={bedEdit.monthlyRent}
                onChange={event => setBedEdit({ ...bedEdit, monthlyRent: Number(event.target.value) })}
                required
              />
              <select
                className="glass-input"
                aria-label="Edit bed availability"
                value={bedEdit.status}
                onChange={event =>
                  setBedEdit({ ...bedEdit, status: event.target.value as UpdateBedInput['status'] })
                }>
                <option value="available">Available</option>
                <option value="maintenance">Maintenance</option>
              </select>
              <button type="submit" className="primary-btn action-btn-sm">Save</button>
            </form>
          ) : null}
          {selectedRoom && roomBeds.length >= ROOM_BED_CAPACITY[selectedRoom.roomType] ? (
            <p className="cell-muted">This room has reached its sharing capacity.</p>
          ) : null}
          {capabilities.canManageInventory &&
          selectedRoom &&
          roomBeds.length < ROOM_BED_CAPACITY[selectedRoom.roomType] ? (
            <form
              className="inventory-add-form inventory-create-form"
              onSubmit={event =>
                void submit(event, async () => {
                  const parsedRent = Number(bedRent);
                  if (!bedNumber.trim() || !Number.isFinite(parsedRent) || parsedRent < 0) {
                    return false;
                  }
                  const payload: NewBedInput = {
                    roomId: selectedRoom.id,
                    bedNumber: bedNumber.trim(),
                    monthlyRent: parsedRent,
                  };
                  const saved = await onAddBed(payload);
                  if (saved !== false) {
                    setBedNumber('');
                  }
                  return saved;
                })}>
              <input
                className="glass-input"
                value={bedNumber}
                onChange={event => setBedNumber(event.target.value)}
                placeholder="Bed number"
                aria-label="Bed number"
                required
              />
              <input
                className="glass-input"
                type="number"
                min="0"
                value={bedRent}
                onChange={event => setBedRent(event.target.value)}
                placeholder="Monthly rent"
                aria-label="Bed rent"
                required
              />
              <button type="submit" className="primary-btn action-btn-sm btn-with-icon">
                <Plus size={13} /> Add bed
              </button>
            </form>
          ) : null}
        </GlassCard>
      </div>
    </div>
  );
}
