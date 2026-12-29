'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { CheckboxField, SelectField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { formatInr, toList } from '@/lib/formatters';
import { createRoom, updateRoom } from '@/services/ownerService';
import type { BathroomType, Floor, Room } from '@/types/console';

const BATHROOMS: { value: BathroomType; label: string }[] = [
  { value: 'attached', label: 'Attached' },
  { value: 'common', label: 'Common' },
];

const MAX_ROOMS_AT_ONCE = 50;

/** `101` and 3 become 101, 102, 103. A name without a number cannot be counted up. */
function roomNames(first: string, count: number): string[] {
  const match = /^(.*?)(\d+)$/.exec(first.trim());
  if (count === 1) return [first.trim()];
  if (!match) throw new Error('To add many rooms, end the first room name with a number.');
  const [, prefix, digits] = match;
  return Array.from(
    { length: count },
    (_, index) => prefix + String(Number(digits) + index).padStart(digits.length, '0'),
  );
}

interface RoomFormProps extends Pick<SectionProps, 'save'> {
  propertyId: string;
  floor: Floor;
  /** Null adds new rooms. */
  room: Room | null;
  onClose: () => void;
}

/** Edits a room, or adds one or many that are alike. */
export function RoomForm({
  propertyId,
  floor,
  room,
  save,
  onClose,
}: RoomFormProps): React.JSX.Element {
  const [name, setName] = useState(room?.roomNumber ?? '');
  const [count, setCount] = useState('1');
  const [totalBeds, setTotalBeds] = useState(String(room?.bedCount ?? 2));
  const [monthlyRent, setMonthlyRent] = useState(String(room?.monthlyRent ?? ''));
  const [bathroomType, setBathroomType] = useState<BathroomType>(room?.bathroomType ?? 'attached');
  const [hasAc, setHasAc] = useState(room?.hasAc ?? false);
  const [amenities, setAmenities] = useState(room?.amenities.join(', ') ?? '');

  const submit = () =>
    save(async () => {
      const details = {
        totalBeds: Number(totalBeds),
        monthlyRent: Number(monthlyRent),
        bathroomType,
        hasAc,
        amenities: toList(amenities),
      };
      if (room) return updateRoom(propertyId, room.id, { name, ...details });
      for (const roomName of roomNames(name, Number(count))) {
        await createRoom(propertyId, floor.id, { name: roomName, ...details });
      }
    });

  return (
    <FormCard
      title={room ? `Edit room ${room.roomNumber}` : `Add rooms to ${floor.name}`}
      submitLabel={room ? 'Save changes' : 'Add rooms'}
      success={room ? 'Room updated.' : 'Rooms added.'}
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label={room ? 'Room number' : 'First room number'}
          value={name}
          onChange={setName}
          placeholder="101"
          maxLength={40}
          required
        />
        {room ? null : (
          <TextField
            label="How many rooms"
            hint="Numbered one after another"
            type="number"
            min={1}
            max={MAX_ROOMS_AT_ONCE}
            value={count}
            onChange={setCount}
            required
          />
        )}
        <TextField
          label="Beds in each room"
          type="number"
          min={1}
          max={30}
          value={totalBeds}
          onChange={setTotalBeds}
          required
        />
        <TextField
          label="Rent for each bed (₹)"
          type="number"
          min={0}
          value={monthlyRent}
          onChange={setMonthlyRent}
          required
        />
        <SelectField
          label="Bathroom"
          value={bathroomType}
          onChange={setBathroomType}
          options={BATHROOMS}
        />
        <TextField
          label="Amenities"
          hint="Separate with commas"
          value={amenities}
          onChange={setAmenities}
        />
      </div>
      <CheckboxField label="Air conditioned" checked={hasAc} onChange={setHasAc} />
      {room ? null : (
        <p className="cell-muted">
          {Number(count) * Number(totalBeds)} new beds at {formatInr(Number(monthlyRent))} each.
        </p>
      )}
    </FormCard>
  );
}
