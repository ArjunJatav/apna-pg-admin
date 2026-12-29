'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { createBuilding, createFloor, updateBuilding, updateFloor } from '@/services/ownerService';
import type { Building, Floor } from '@/types/console';

interface FormProps extends Pick<SectionProps, 'save'> {
  propertyId: string;
  onClose: () => void;
}

interface BuildingFormProps extends FormProps {
  /** Null adds a new building. */
  building: Building | null;
}

export function BuildingForm({
  propertyId,
  building,
  save,
  onClose,
}: BuildingFormProps): React.JSX.Element {
  const [name, setName] = useState(building?.name ?? '');
  const [notes, setNotes] = useState(building?.notes ?? '');

  return (
    <FormCard
      title={building ? `Edit ${building.name}` : 'Add a building'}
      submitLabel={building ? 'Save changes' : 'Add building'}
      success={building ? 'Building updated.' : 'Building added.'}
      onSubmit={() =>
        save(() =>
          building
            ? updateBuilding(propertyId, building.id, { name, notes })
            : createBuilding(propertyId, { name, notes }),
        )
      }
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label="Building name"
          value={name}
          onChange={setName}
          placeholder="Building A"
          maxLength={60}
          required
        />
        <TextField label="Notes" value={notes} onChange={setNotes} maxLength={500} />
      </div>
    </FormCard>
  );
}

interface FloorFormProps extends FormProps {
  buildingId: string;
  /** Null adds a new floor. */
  floor: Floor | null;
  /** Suggested for a new floor. */
  nextNumber: number;
}

export function FloorForm({
  propertyId,
  buildingId,
  floor,
  nextNumber,
  save,
  onClose,
}: FloorFormProps): React.JSX.Element {
  const [floorNumber, setFloorNumber] = useState(String(floor?.floorNumber ?? nextNumber));
  const [name, setName] = useState(floor?.name ?? '');

  const submit = () =>
    save(() => {
      const input = {
        floorNumber: Number(floorNumber),
        name: name.trim() || (Number(floorNumber) === 0 ? 'Ground floor' : `Floor ${floorNumber}`),
      };
      return floor
        ? updateFloor(propertyId, floor.id, input)
        : createFloor(propertyId, buildingId, input);
    });

  return (
    <FormCard
      title={floor ? `Edit ${floor.name}` : 'Add a floor'}
      submitLabel={floor ? 'Save changes' : 'Add floor'}
      success={floor ? 'Floor updated.' : 'Floor added.'}
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label="Floor number"
          hint="0 is the ground floor"
          type="number"
          min={-5}
          max={100}
          value={floorNumber}
          onChange={setFloorNumber}
          required
        />
        <TextField label="Floor name (optional)" value={name} onChange={setName} maxLength={60} />
      </div>
    </FormCard>
  );
}
