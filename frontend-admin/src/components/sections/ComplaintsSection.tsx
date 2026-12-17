'use client';

import React, { useMemo, useState } from 'react';
import { Send, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewWhatsAppLogInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { getComplaintStatusMeta, getWhatsAppStatusMeta } from '@/lib/formatters';
import type {
  AdminComplaint,
  AdminProperty,
  AdminWhatsAppLog,
  ComplaintStatus,
} from '@/types/admin';

interface ComplaintsSectionProps {
  complaints: AdminComplaint[];
  whatsAppLogs: AdminWhatsAppLog[];
  properties: AdminProperty[];
  capabilities: RoleCapabilities;
  onUpdateComplaintStatus: (
    id: string,
    status: ComplaintStatus,
  ) => void | Promise<boolean>;
  onSendWhatsAppNotice: (payload: NewWhatsAppLogInput) => void | Promise<boolean>;
}

const WHATSAPP_COLUMNS: Array<TableColumn<AdminWhatsAppLog>> = [
  {
    key: 'template',
    header: 'Template',
    cellClassName: 'cell-strong',
    render: log => log.templateName,
  },
  { key: 'recipient', header: 'Recipient', render: log => log.recipientPhone },
  { key: 'property', header: 'Property', render: log => log.propertyName },
  { key: 'timestamp', header: 'Timestamp', render: log => log.createdAt },
  {
    key: 'delivery',
    header: 'Delivery',
    render: log => {
      const meta = getWhatsAppStatusMeta(log.status);
      return <StatusChip status={meta.tone} label={meta.label} />;
    },
  },
];

/** Displays complaints and WhatsApp logs with role-specific workflow actions. */
export function ComplaintsSection({
  complaints,
  whatsAppLogs,
  properties,
  capabilities,
  onUpdateComplaintStatus,
  onSendWhatsAppNotice,
}: ComplaintsSectionProps): React.JSX.Element {
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [recipientPhone, setRecipientPhone] = useState('+91 99002 44556');
  const [templateName, setTemplateName] = useState('rent_due_reminder');
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');

  const complaintColumns = useMemo<Array<TableColumn<AdminComplaint>>>(
    () => [
      { key: 'title', header: 'Issue', cellClassName: 'cell-strong', render: c => c.title },
      { key: 'property', header: 'Property', render: c => c.propertyName },
      { key: 'tenant', header: 'Tenant', render: c => c.tenantName },
      { key: 'category', header: 'Category', render: c => c.category },
      {
        key: 'status',
        header: 'Status',
        render: c => {
          const meta = getComplaintStatusMeta(c.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        render: c => {
          if (c.status === 'resolved') {
            return '—';
          }
          return (
            <div className="table-actions">
              {capabilities.canAdvanceComplaint && c.status === 'open' ? (
                <button
                  type="button"
                  className="glass-pill action-btn-sm"
                  onClick={() => onUpdateComplaintStatus(c.id, 'in_progress')}>
                  Start Work
                </button>
              ) : null}
              <button
                type="button"
                className="primary-btn action-btn-sm"
                onClick={() => onUpdateComplaintStatus(c.id, 'resolved')}>
                Mark Resolved
              </button>
            </div>
          );
        },
      },
    ],
    [capabilities.canAdvanceComplaint, onUpdateComplaintStatus],
  );

  async function handleSendNotice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetProperty = properties.find(property => property.id === propertyId) ?? properties[0];
    if (!recipientPhone.trim() || !templateName || !targetProperty) {
      return;
    }

    const saved = await onSendWhatsAppNotice({
      propertyId: targetProperty.id,
      recipientPhone: recipientPhone.trim(),
      templateName,
      propertyName: targetProperty.name,
    });
    if (saved === false) {
      return;
    }
    setShowNoticeForm(false);
  }

  return (
    <>
      <DataTable
        title={capabilities.canAdvanceComplaint ? 'Property Complaints' : 'Escalated Complaints'}
        rows={complaints}
        columns={complaintColumns}
        getRowKey={c => c.id}
        emptyMessage="No complaints match your search."
      />

      {capabilities.canSendWhatsAppNotice && showNoticeForm ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">Send WhatsApp Notice</h2>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => setShowNoticeForm(false)}>
              <X size={13} />
            </button>
          </div>
          <form onSubmit={handleSendNotice} className="auth-form">
            <div className="inline-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="wa-property">
                  Property
                </label>
                <select
                  id="wa-property"
                  className="glass-input"
                    value={propertyId || properties[0]?.id || ''}
                    onChange={e => setPropertyId(e.target.value)}
                  required>
                  {properties.map(p => (
                      <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="wa-template">
                  Template
                </label>
                <select
                  id="wa-template"
                  className="glass-input"
                  value={templateName}
                  onChange={e => setTemplateName(e.target.value)}
                  required>
                  <option value="rent_due_reminder">rent_due_reminder</option>
                  <option value="rent_receipt_confirmed">rent_receipt_confirmed</option>
                  <option value="maintenance_update">maintenance_update</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="wa-phone">
                  Recipient Phone
                </label>
                <input
                  id="wa-phone"
                  className="glass-input"
                  value={recipientPhone}
                  onChange={e => setRecipientPhone(e.target.value)}
                  placeholder="+91 99002 44556"
                  required
                />
              </div>
            </div>
            <div className="inline-form-actions">
              <button type="submit" className="primary-btn action-btn-sm btn-with-icon">
                <Send size={13} />
                <span>Send Notice</span>
              </button>
            </div>
          </form>
        </GlassCard>
      ) : null}

      <DataTable
        title={
          capabilities.canSendWhatsAppNotice
            ? 'Tenant WhatsApp Notices'
            : 'Official WhatsApp Business Logs'
        }
        rows={whatsAppLogs}
        columns={WHATSAPP_COLUMNS}
        getRowKey={log => log.id}
        headerAction={
          capabilities.canSendWhatsAppNotice && properties.length > 0 && !showNoticeForm ? (
            <button
              type="button"
              className="primary-btn action-btn-sm btn-with-icon"
              onClick={() => setShowNoticeForm(true)}>
              <Send size={13} />
              <span>Send Notice</span>
            </button>
          ) : null
        }
        emptyMessage="No WhatsApp logs match your search."
      />
    </>
  );
}
