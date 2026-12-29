'use client';

import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField, TextAreaField } from '@/components/ui/Field';
import { FilterBar } from '@/components/ui/FilterBar';
import { FormCard } from '@/components/ui/FormCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { fileUrl } from '@/lib/api/config';
import { formatDate, formatDateTime } from '@/lib/dates';
import { toLabel } from '@/lib/formatters';
import { openWhatsApp } from '@/lib/whatsapp';
import { logMessage, updateComplaint } from '@/services/ownerService';
import type { Complaint, ComplaintStatus, MessageLog, Tenant } from '@/types/console';

const TABS = [
  { value: 'complaints', label: 'Complaints' },
  { value: 'messages', label: 'WhatsApp messages' },
] as const;

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
] as const;

const TEMPLATES = [
  {
    value: 'maintenance_update',
    label: 'Maintenance update',
    text: 'Hello {name}, we are working on a repair at {property}. We will update you soon.',
  },
  {
    value: 'complaint_update',
    label: 'Complaint update',
    text: 'Hello {name}, there is an update on your complaint at {property}. Please check the Apna PG app.',
  },
  {
    value: 'welcome_tenant',
    label: 'Welcome',
    text: 'Hello {name}, welcome to {property}! Sign in to the Apna PG app with this number to see your rent and notices.',
  },
  { value: 'notice', label: 'Custom message', text: 'Hello {name}, ' },
] as const;

const MESSAGE_COLUMNS: TableColumn<MessageLog>[] = [
  { header: 'Message', cellClassName: 'cell-strong', render: m => toLabel(m.templateName) },
  { header: 'Phone', render: m => m.recipientPhone },
  { header: 'Property', render: m => m.propertyName },
  { header: 'Opened', render: m => formatDateTime(m.createdAt) },
];

/** Tenants' complaints and the WhatsApp messages the owner has sent. */
export function ComplaintsSection({ can, data, all, save }: SectionProps): React.JSX.Element {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('complaints');
  const [status, setStatus] = useState<(typeof STATUSES)[number]['value']>('all');
  const [resolving, setResolving] = useState<Complaint | null>(null);
  const [isWriting, setIsWriting] = useState(false);

  const currentTenants = all.tenants.filter(t => t.status !== 'inactive');
  const complaints = data.complaints.filter(c => status === 'all' || c.status === status);

  const setComplaintStatus = (complaint: Complaint, next: ComplaintStatus) =>
    save(() => updateComplaint(complaint.propertyId, complaint.id, { status: next }));

  const columns: TableColumn<Complaint>[] = [
    {
      header: 'Issue',
      render: c => (
        <>
          <div className="cell-strong">{c.title}</div>
          <div className="cell-muted">{c.description}</div>
          {c.photoUrl ? (
            <a className="auth-link" href={fileUrl(c.photoUrl)} target="_blank" rel="noreferrer">
              View photo
            </a>
          ) : null}
          {c.ownerNotes ? <div className="cell-muted">Reply: {c.ownerNotes}</div> : null}
        </>
      ),
    },
    { header: 'Property', render: c => c.propertyName },
    { header: 'Tenant', render: c => c.tenantName },
    { header: 'Category', render: c => c.category },
    { header: 'Raised', render: c => formatDate(c.createdAt) },
    { header: 'Status', render: c => <StatusChip status={c.status} /> },
  ];
  if (can.canManagePg) {
    columns.push({
      header: 'Actions',
      render: c => (
        <div className="table-actions">
          {c.status === 'open' ? (
            <ActionButton
              success="Marked as in progress."
              onAction={() => setComplaintStatus(c, 'in_progress')}>
              Start work
            </ActionButton>
          ) : null}
          {c.status === 'resolved' ? (
            <ActionButton
              success="Complaint reopened."
              onAction={() => setComplaintStatus(c, 'open')}>
              Reopen
            </ActionButton>
          ) : (
            <ActionButton variant="primary" onAction={() => setResolving(c)}>
              Resolve
            </ActionButton>
          )}
        </div>
      ),
    });
  }

  return (
    <>
      <FilterBar label="View" value={tab} options={TABS} onChange={setTab} />
      {tab === 'complaints' ? (
        <>
          {resolving ? (
            <ResolveForm
              key={resolving.id}
              complaint={resolving}
              save={save}
              onClose={() => setResolving(null)}
            />
          ) : null}
          <FilterBar label="Status" value={status} options={STATUSES} onChange={setStatus} />
          <DataTable
            title="Complaints"
            rows={complaints}
            columns={columns}
            emptyMessage="No complaints here."
          />
        </>
      ) : (
        <>
          {isWriting ? (
            <MessageForm tenants={currentTenants} save={save} onClose={() => setIsWriting(false)} />
          ) : null}
          <DataTable
            title="WhatsApp messages"
            rows={data.whatsAppLogs}
            columns={MESSAGE_COLUMNS}
            emptyMessage="No messages yet."
            headerAction={
              can.canManagePg && currentTenants.length ? (
                <ActionButton variant="primary" onAction={() => setIsWriting(true)}>
                  <MessageCircle size={13} /> New message
                </ActionButton>
              ) : null
            }
          />
        </>
      )}
    </>
  );
}

interface ResolveFormProps extends Pick<SectionProps, 'save'> {
  complaint: Complaint;
  onClose: () => void;
}

function ResolveForm({ complaint, save, onClose }: ResolveFormProps): React.JSX.Element {
  const [ownerNotes, setOwnerNotes] = useState(complaint.ownerNotes ?? '');
  return (
    <FormCard
      title={`Resolve: ${complaint.title}`}
      submitLabel="Mark as resolved"
      success="Complaint resolved."
      onSubmit={() =>
        save(() =>
          updateComplaint(complaint.propertyId, complaint.id, { status: 'resolved', ownerNotes }),
        )
      }
      onClose={onClose}>
      <TextAreaField
        label="What was done"
        hint="The tenant sees this."
        value={ownerNotes}
        onChange={setOwnerNotes}
        maxLength={500}
        required
      />
    </FormCard>
  );
}

interface MessageFormProps extends Pick<SectionProps, 'save'> {
  tenants: Tenant[];
  onClose: () => void;
}

function MessageForm({ tenants, save, onClose }: MessageFormProps): React.JSX.Element {
  const [tenantId, setTenantId] = useState(tenants[0].id);
  const [template, setTemplate] = useState<string>(TEMPLATES[0].value);
  const [edited, setEdited] = useState<string | null>(null);

  const tenant = tenants.find(t => t.id === tenantId) ?? tenants[0];
  const suggested = (TEMPLATES.find(t => t.value === template) ?? TEMPLATES[0]).text
    .replace('{name}', tenant.name)
    .replace('{property}', tenant.propertyName);
  const message = edited ?? suggested;

  const submit = () => {
    // Before the request, or the browser blocks the new window.
    openWhatsApp(tenant.phone, message);
    return save(() =>
      logMessage(tenant.propertyId, { recipientPhone: tenant.phone, templateName: template }),
    );
  };

  return (
    <FormCard
      title="New WhatsApp message"
      submitLabel="Open WhatsApp"
      success="WhatsApp opened. Press send there."
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        <SelectField
          label="Tenant"
          value={tenantId}
          onChange={id => {
            setTenantId(id);
            setEdited(null);
          }}
          options={tenants.map(t => ({ value: t.id, label: `${t.name} · ${t.propertyName}` }))}
        />
        <SelectField
          label="Type"
          value={template}
          onChange={value => {
            setTemplate(value);
            setEdited(null);
          }}
          options={TEMPLATES}
        />
      </div>
      <TextAreaField label="Message" value={message} onChange={setEdited} required />
    </FormCard>
  );
}
