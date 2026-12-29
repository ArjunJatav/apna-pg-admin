'use client';

import React, { useState } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/dates';
import { fetchBroadcasts, sendBroadcast } from '@/services/platformService';
import type { AppRole, Broadcast } from '@/types/platform';

const AUDIENCES: { value: AppRole | ''; label: string }[] = [
  { value: '', label: 'Owners and tenants' },
  { value: 'owner', label: 'Owners' },
  { value: 'tenant', label: 'Tenants' },
];

const COLUMNS: TableColumn<Broadcast>[] = [
  {
    header: 'Message',
    render: b => (
      <>
        <div className="cell-strong">{b.title}</div>
        <div className="cell-muted">{b.body}</div>
      </>
    ),
  },
  {
    header: 'Sent to',
    render: b =>
      [AUDIENCES.find(a => a.value === (b.targetRole ?? ''))?.label, b.targetCity]
        .filter(Boolean)
        .join(' in '),
  },
  { header: 'People', render: b => b.deliveryCount },
  { header: 'By', render: b => b.admin?.name },
  { header: 'Sent', render: b => formatDateTime(b.createdAt) },
];

/** Messages to many people at once, shown in their app's notifications. */
export function BroadcastsSection(): React.JSX.Element {
  const broadcasts = useResource(fetchBroadcasts);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetRole, setTargetRole] = useState<AppRole | ''>('');
  const [targetCity, setTargetCity] = useState('');

  async function submit() {
    await sendBroadcast({ title, body, targetRole: targetRole || undefined, targetCity });
    setTitle('');
    setBody('');
    await broadcasts.reload();
  }

  return (
    <>
      <FormCard
        title="Send a message"
        submitLabel="Send now"
        success="Message sent."
        onSubmit={submit}>
        <div className="inline-form-grid">
          <SelectField
            label="Send to"
            value={targetRole}
            onChange={setTargetRole}
            options={AUDIENCES}
          />
          <TextField
            label="City (optional)"
            value={targetCity}
            onChange={setTargetCity}
            placeholder="All cities"
          />
        </div>
        <TextField
          label="Title"
          value={title}
          onChange={setTitle}
          minLength={2}
          maxLength={120}
          required
        />
        <TextAreaField
          label="Message"
          value={body}
          onChange={setBody}
          minLength={3}
          maxLength={1000}
          required
        />
      </FormCard>
      <ResourceView resource={broadcasts}>
        {rows => (
          <DataTable
            title="Sent messages"
            rows={rows}
            columns={COLUMNS}
            emptyMessage="Nothing sent yet."
          />
        )}
      </ResourceView>
    </>
  );
}
