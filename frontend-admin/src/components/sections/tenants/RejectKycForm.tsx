'use client';

import React, { useState } from 'react';
import type { SectionProps } from '@/components/sections/types';
import { TextAreaField } from '@/components/ui/Field';
import { FormCard } from '@/components/ui/FormCard';
import { setTenantKyc } from '@/services/platformService';
import type { Tenant } from '@/types/console';

interface RejectKycFormProps extends Pick<SectionProps, 'save'> {
  tenant: Tenant;
  onClose: () => void;
}

export function RejectKycForm({ tenant, save, onClose }: RejectKycFormProps): React.JSX.Element {
  const [reason, setReason] = useState('');
  return (
    <FormCard
      title={`Reject the ID of ${tenant.name}`}
      submitLabel="Reject ID"
      success="ID rejected. The owner and tenant have been told."
      onSubmit={() => save(() => setTenantKyc(tenant.id, 'rejected', reason))}
      onClose={onClose}>
      <TextAreaField
        label="Reason"
        hint="The owner and the tenant see this."
        value={reason}
        onChange={setReason}
        maxLength={300}
        required
      />
    </FormCard>
  );
}
