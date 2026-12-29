'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { Alert } from '@/components/ui/Alert';
import { SelectField, TextField, toOptions } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { pickProperties } from '@/domain/overview';
import { today } from '@/lib/dates';
import { formatInr } from '@/lib/formatters';
import { createTenant } from '@/services/ownerService';
import type { Dataset } from '@/types/console';

const ID_TYPES = ['Aadhaar', 'PAN', 'Passport', 'Driving licence', 'Voter ID'].map(value => ({
  value,
  label: value,
}));

const PHONE_PATTERN = '(\\+?91|0)?[ \\-]?[6-9][0-9]{4}[ ]?[0-9]{5}';

function freeBedsIn(all: Dataset, propertyId: string) {
  const { rooms, beds } = pickProperties(all, new Set([propertyId]));
  const roomName = new Map(rooms.map(room => [room.id, room.roomNumber]));
  return beds
    .filter(bed => bed.status === 'available')
    .map(bed => ({
      id: bed.id,
      monthlyRent: bed.monthlyRent,
      name: `Room ${roomName.get(bed.roomId)} · Bed ${bed.bedNumber} · ${formatInr(bed.monthlyRent)}`,
    }));
}

interface TenantFormProps extends Pick<SectionProps, 'all' | 'save'> {
  onClose: () => void;
}

/** Adds a tenant to a free bed. A future joining date reserves the bed. */
export function TenantForm({ all, save, onClose }: TenantFormProps): React.JSX.Element {
  const properties = all.properties.filter(p => p.status === 'active');
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const beds = freeBedsIn(all, propertyId);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    bedId: beds[0]?.id ?? '',
    monthlyRent: String(beds[0]?.monthlyRent ?? ''),
    securityDeposit: '',
    joiningDate: today(),
    idType: ID_TYPES[0].value,
    idLast4: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });
  const change = (values: Partial<typeof form>) => setForm(current => ({ ...current, ...values }));

  const chooseBed = (bed: (typeof beds)[number] | undefined) =>
    change({ bedId: bed?.id ?? '', monthlyRent: String(bed?.monthlyRent ?? '') });

  const submit = () =>
    save(() =>
      createTenant(propertyId, {
        ...form,
        monthlyRent: Number(form.monthlyRent),
        securityDeposit: Number(form.securityDeposit),
        idType: form.idLast4 ? form.idType : null,
        idLast4: form.idLast4 || null,
      }),
    );

  return (
    <FormCard
      title="Add a tenant"
      submitLabel={form.joiningDate > today() ? 'Reserve bed' : 'Add tenant'}
      success="Tenant added."
      isDisabled={!form.bedId}
      onSubmit={submit}
      onClose={onClose}>
      <fieldset className="form-group">
        <legend>Tenant</legend>
        <div className="inline-form-grid">
          <TextField
            label="Full name"
            value={form.fullName}
            onChange={fullName => change({ fullName })}
            minLength={2}
            required
          />
          <TextField
            label="Mobile number"
            hint="They sign in to the app with this number."
            type="tel"
            pattern={PHONE_PATTERN}
            title="10-digit Indian mobile number"
            value={form.phone}
            onChange={phone => change({ phone })}
            required
          />
          <SelectField
            label="ID type"
            value={form.idType}
            onChange={idType => change({ idType })}
            options={ID_TYPES}
          />
          <TextField
            label="Last 4 characters of the ID"
            hint="Never enter the full number."
            value={form.idLast4}
            onChange={idLast4 => change({ idLast4 })}
            pattern="[A-Za-z0-9]{4}"
            maxLength={4}
          />
          <TextField
            label="Emergency contact name"
            value={form.emergencyContactName}
            onChange={emergencyContactName => change({ emergencyContactName })}
            maxLength={80}
          />
          <TextField
            label="Emergency contact number"
            type="tel"
            pattern={PHONE_PATTERN}
            title="10-digit Indian mobile number"
            value={form.emergencyContactPhone}
            onChange={emergencyContactPhone => change({ emergencyContactPhone })}
          />
        </div>
      </fieldset>
      <fieldset className="form-group">
        <legend>Bed and rent</legend>
        {beds.length ? null : (
          <Alert>
            {properties.length
              ? 'This property has no free bed. Add one in Buildings & Beds.'
              : 'Add a property first.'}
          </Alert>
        )}
        <div className="inline-form-grid">
          <SelectField
            label="Property"
            value={propertyId}
            onChange={id => {
              setPropertyId(id);
              chooseBed(freeBedsIn(all, id)[0]);
            }}
            options={toOptions(properties)}
          />
          <SelectField
            label="Bed"
            value={form.bedId}
            onChange={id => chooseBed(beds.find(bed => bed.id === id))}
            options={toOptions(beds)}
          />
          <TextField
            label="Monthly rent (₹)"
            type="number"
            min={0}
            value={form.monthlyRent}
            onChange={monthlyRent => change({ monthlyRent })}
            required
          />
          <TextField
            label="Security deposit agreed (₹)"
            hint="When you receive it, add it with the Deposit button."
            type="number"
            min={0}
            value={form.securityDeposit}
            onChange={securityDeposit => change({ securityDeposit })}
          />
          <TextField
            label="Joining date"
            type="date"
            value={form.joiningDate}
            onChange={joiningDate => change({ joiningDate })}
            required
          />
        </div>
      </fieldset>
    </FormCard>
  );
}
