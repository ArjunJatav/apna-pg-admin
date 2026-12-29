'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { ResourceView } from '@/components/ui/ResourceView';
import { StatusChip } from '@/components/ui/StatusChip';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/dates';
import { createTicket, fetchTickets } from '@/services/ownerService';
import type { Ticket } from '@/types/owner';

const COLUMNS: TableColumn<Ticket>[] = [
  {
    header: 'Question',
    render: t => (
      <>
        <div className="cell-strong">{t.subject}</div>
        <div className="cell-muted">{t.body}</div>
      </>
    ),
  },
  { header: 'Reply', render: t => t.replyNote ?? 'Not yet' },
  { header: 'Sent', render: t => formatDate(t.createdAt) },
  { header: 'Status', render: t => <StatusChip status={t.status} /> },
];

/** Questions the owner has sent to Apna PG, with the replies. */
export function SupportSection({ user }: SectionProps): React.JSX.Element {
  const tickets = useResource(fetchTickets);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  async function submit() {
    await createTicket({ subject, body });
    setSubject('');
    setBody('');
    await tickets.reload();
  }

  return (
    <>
      {user.isReadOnly ? null : (
        <FormCard
          title="Ask Apna PG"
          submitLabel="Send"
          success="Sent. The reply will show here and in your app."
          onSubmit={submit}>
          <TextField
            label="Subject"
            value={subject}
            onChange={setSubject}
            minLength={3}
            maxLength={120}
            required
          />
          <TextAreaField
            label="What do you need help with?"
            value={body}
            onChange={setBody}
            minLength={5}
            maxLength={2000}
            required
          />
        </FormCard>
      )}
      <ResourceView resource={tickets}>
        {rows => (
          <DataTable
            title="Your questions"
            rows={rows}
            columns={COLUMNS}
            emptyMessage="You have not asked anything yet."
          />
        )}
      </ResourceView>
    </>
  );
}
