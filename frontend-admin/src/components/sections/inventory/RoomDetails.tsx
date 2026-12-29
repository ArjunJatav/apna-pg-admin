'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { SelectField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatInr, toLabel } from '@/lib/formatters';
import { deleteRoom, updateBed } from '@/services/ownerService';
import type { Bed, Room, Tenant } from '@/types/console';

interface RoomDetailsProps extends Pick<SectionProps, 'save'> {
  propertyId: string;
  room: Room;
  beds: Bed[];
  tenants: Tenant[];
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}

/** The beds of one room: who has each, its rent, and whether it is under repair. */
export function RoomDetails({
  propertyId,
  room,
  beds,
  tenants,
  canEdit,
  save,
  onEdit,
  onClose,
}: RoomDetailsProps): React.JSX.Element {
  const [editing, setEditing] = useState<Bed | null>(null);
  const tenantOf = (bed: Bed) =>
    tenants.find(t => t.bedId === bed.id && t.status !== 'inactive')?.name;

  return (
    <>
      <GlassCard className="inline-form-card">
        <div className="table-header-row">
          <h2 className="section-title">Room {room.roomNumber}</h2>
          <div className="table-actions">
            {canEdit ? (
              <>
                <ActionButton onAction={onEdit}>Edit room</ActionButton>
                <ActionButton
                  variant="danger"
                  confirm={`Delete room ${room.roomNumber} and its beds?`}
                  success="Room deleted."
                  onAction={async () => {
                    await save(() => deleteRoom(propertyId, room.id));
                    onClose();
                  }}>
                  Delete
                </ActionButton>
              </>
            ) : null}
            <ActionButton onAction={onClose}>Close</ActionButton>
          </div>
        </div>
        {room.amenities.length ? <p className="cell-muted">{room.amenities.join(', ')}</p> : null}
        <ul className="plain-list">
          {beds.map(bed => (
            <li key={bed.id}>
              <span>
                Bed {bed.bedNumber} · {tenantOf(bed) ?? toLabel(bed.status)} ·{' '}
                {formatInr(bed.monthlyRent)}
              </span>
              {canEdit ? <ActionButton onAction={() => setEditing(bed)}>Edit</ActionButton> : null}
            </li>
          ))}
        </ul>
      </GlassCard>
      {editing ? (
        <BedForm
          key={editing.id}
          propertyId={propertyId}
          bed={editing}
          save={save}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

interface BedFormProps extends Pick<SectionProps, 'save'> {
  propertyId: string;
  bed: Bed;
  onClose: () => void;
}

function BedForm({ propertyId, bed, save, onClose }: BedFormProps): React.JSX.Element {
  const [monthlyRent, setMonthlyRent] = useState(String(bed.monthlyRent));
  const [use, setUse] = useState<'ready' | 'repair'>(
    bed.status === 'maintenance' ? 'repair' : 'ready',
  );

  return (
    <FormCard
      title={`Edit bed ${bed.bedNumber}`}
      submitLabel="Save changes"
      success="Bed updated."
      onSubmit={() =>
        save(() =>
          updateBed(propertyId, bed.id, {
            monthlyRent: Number(monthlyRent),
            underMaintenance: use === 'repair',
          }),
        )
      }
      onClose={onClose}>
      <div className="inline-form-grid">
        <TextField
          label="Monthly rent (₹)"
          hint="Used for the next tenant."
          type="number"
          min={0}
          value={monthlyRent}
          onChange={setMonthlyRent}
          required
        />
        <SelectField
          label="Condition"
          value={use}
          onChange={setUse}
          options={[
            { value: 'ready', label: 'Ready to use' },
            { value: 'repair', label: 'Under repair' },
          ]}
        />
      </div>
    </FormCard>
  );
}
