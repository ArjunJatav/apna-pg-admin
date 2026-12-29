'use client';

import React, { useState } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField, TextAreaField } from '@/components/ui/Field';
import { FilterBar } from '@/components/ui/FilterBar';
import { FormCard } from '@/components/ui/FormCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { fetchTickets, updateTicket } from '@/services/platformService';
import type { TicketStatus } from '@/types/owner';
import type { PlatformTicket } from '@/types/platform';

const STATUSES: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

/** Questions from owners and tenants. A reply is sent to their app. */
export function TicketsSection(): React.JSX.Element {
  const tickets = useResource(fetchTickets);
  const [status, setStatus] = useState<TicketStatus | 'all'>('all');
  const [answering, setAnswering] = useState<PlatformTicket | null>(null);

  const columns: TableColumn<PlatformTicket>[] = [
    {
      header: 'Question',
      render: t => (
        <>
          <div className="cell-strong">{t.subject}</div>
          <div className="cell-muted">{t.body}</div>
          {t.replyNote ? <div className="cell-muted">Reply: {t.replyNote}</div> : null}
        </>
      ),
    },
    {
      header: 'From',
      render: t => (
        <>
          <div>{t.user.name}</div>
          <div className="cell-muted">
            {t.user.phone} · {t.user.role}
          </div>
        </>
      ),
    },
    { header: 'Handled by', render: t => t.assignedAdmin?.name ?? '—' },
    { header: 'Sent', render: t => formatDate(t.createdAt) },
    { header: 'Status', render: t => <StatusChip status={t.status} /> },
    {
      header: 'Actions',
      render: t => (
        <ActionButton variant="primary" onAction={() => setAnswering(t)}>
          Reply
        </ActionButton>
      ),
    },
  ];

  return (
    <>
      <FilterBar
        label="Status"
        value={status}
        options={[{ value: 'all', label: 'All' }, ...STATUSES]}
        onChange={setStatus}
      />
      {answering ? (
        <ReplyForm
          key={answering.id}
          ticket={answering}
          onSaved={tickets.reload}
          onClose={() => setAnswering(null)}
        />
      ) : null}
      <ResourceView resource={tickets}>
        {rows => (
          <DataTable
            title="Support tickets"
            rows={rows.filter(t => status === 'all' || t.status === status)}
            columns={columns}
            emptyMessage="No tickets here."
          />
        )}
      </ResourceView>
    </>
  );
}

interface ReplyFormProps {
  ticket: PlatformTicket;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

function ReplyForm({ ticket, onSaved, onClose }: ReplyFormProps): React.JSX.Element {
  const [replyNote, setReplyNote] = useState(ticket.replyNote ?? '');
  const [status, setStatus] = useState<TicketStatus>(
    ticket.status === 'open' ? 'resolved' : ticket.status,
  );
  return (
    <FormCard
      title={`Reply: ${ticket.subject}`}
      submitLabel="Save"
      success="Ticket updated."
      onSubmit={async () => {
        await updateTicket(ticket.id, { status, replyNote });
        await onSaved();
      }}
      onClose={onClose}>
      <p>{ticket.body}</p>
      <TextAreaField label="Reply" value={replyNote} onChange={setReplyNote} maxLength={2000} />
      <SelectField label="Status" value={status} onChange={setStatus} options={STATUSES} />
    </FormCard>
  );
}
