'use client';

import React, { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
  toOptions,
} from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { createNotice, deleteNotice, fetchNotices, updateNotice } from '@/services/ownerService';
import type { Notice } from '@/types/owner';

/** Notices that tenants of a property read in their app. */
export function NoticesSection({ can, all }: SectionProps): React.JSX.Element {
  const properties = all.properties.filter(p => p.status === 'active');
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');

  if (!propertyId) {
    return (
      <GlassCard className="inline-form-card">
        <h2 className="section-title">Notices</h2>
        <p className="cell-muted">Add a property first, then post notices for its tenants.</p>
      </GlassCard>
    );
  }
  return (
    <>
      <GlassCard className="inline-form-card">
        <SelectField
          label="Property"
          value={propertyId}
          onChange={setPropertyId}
          options={toOptions(properties)}
        />
      </GlassCard>
      <PropertyNotices key={propertyId} propertyId={propertyId} canEdit={can.canManagePg} />
    </>
  );
}

interface PropertyNoticesProps {
  propertyId: string;
  canEdit: boolean;
}

function PropertyNotices({ propertyId, canEdit }: PropertyNoticesProps): React.JSX.Element {
  const load = useCallback(() => fetchNotices(propertyId), [propertyId]);
  const notices = useResource(load);
  const [editing, setEditing] = useState<Notice | 'new' | null>(null);

  const columns: TableColumn<Notice>[] = [
    {
      header: 'Notice',
      render: n => (
        <>
          <div className="cell-strong">{n.title}</div>
          <div className="cell-muted">{n.body}</div>
        </>
      ),
    },
    { header: 'Written', render: n => formatDate(n.createdAt) },
    {
      header: 'Status',
      render: n => <StatusChip status={n.isPublished ? 'published' : 'draft'} />,
    },
  ];
  if (canEdit) {
    columns.push({
      header: 'Actions',
      render: n => (
        <div className="table-actions">
          <ActionButton onAction={() => setEditing(n)}>Edit</ActionButton>
          <ActionButton
            variant="danger"
            confirm={`Delete "${n.title}"?`}
            success="Notice deleted."
            onAction={async () => {
              await deleteNotice(propertyId, n.id);
              await notices.reload();
            }}>
            Delete
          </ActionButton>
        </div>
      ),
    });
  }

  return (
    <>
      {editing ? (
        <NoticeForm
          key={editing === 'new' ? 'new' : editing.id}
          propertyId={propertyId}
          notice={editing === 'new' ? null : editing}
          onSaved={notices.reload}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ResourceView resource={notices}>
        {rows => (
          <DataTable
            title="Notices"
            rows={rows}
            columns={columns}
            emptyMessage="No notices yet."
            headerAction={
              canEdit ? (
                <ActionButton variant="primary" onAction={() => setEditing('new')}>
                  <Plus size={13} /> New notice
                </ActionButton>
              ) : null
            }
          />
        )}
      </ResourceView>
    </>
  );
}

interface NoticeFormProps {
  propertyId: string;
  /** Null writes a new notice. */
  notice: Notice | null;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

function NoticeForm({ propertyId, notice, onSaved, onClose }: NoticeFormProps): React.JSX.Element {
  const [title, setTitle] = useState(notice?.title ?? '');
  const [body, setBody] = useState(notice?.body ?? '');
  const [isPublished, setIsPublished] = useState(notice?.isPublished ?? true);

  async function submit() {
    const input = { title, body, isPublished };
    await (notice ? updateNotice(propertyId, notice.id, input) : createNotice(propertyId, input));
    await onSaved();
  }

  return (
    <FormCard
      title={notice ? 'Edit notice' : 'New notice'}
      submitLabel={isPublished ? 'Publish' : 'Save draft'}
      success={isPublished ? 'Notice published. Tenants can see it.' : 'Draft saved.'}
      onSubmit={submit}
      onClose={onClose}>
      <TextField
        label="Title"
        value={title}
        onChange={setTitle}
        minLength={2}
        maxLength={120}
        required
      />
      <TextAreaField label="Message" value={body} onChange={setBody} minLength={3} required />
      <CheckboxField label="Show to tenants now" checked={isPublished} onChange={setIsPublished} />
    </FormCard>
  );
}
