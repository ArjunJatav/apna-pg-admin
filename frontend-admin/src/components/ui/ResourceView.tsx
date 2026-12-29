import React from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { Alert } from '@/components/ui/Alert';
import { GlassCard } from '@/components/ui/GlassCard';
import type { Resource } from '@/hooks/useResource';

interface ResourceViewProps<T> {
  resource: Resource<T>;
  children: (data: T) => React.ReactNode;
}

/** Shows loading, an error with a retry, or the data. Old data stays when a refresh fails. */
export function ResourceView<T>({ resource, children }: ResourceViewProps<T>): React.JSX.Element {
  const { data, error, reload } = resource;
  return (
    <>
      {error ? (
        <GlassCard className="inline-form-card">
          <Alert>{error}</Alert>
          <div>
            <ActionButton variant="primary" onAction={reload}>
              Try again
            </ActionButton>
          </div>
        </GlassCard>
      ) : null}
      {data === null && !error ? (
        <GlassCard className="inline-form-card">Loading…</GlassCard>
      ) : null}
      {data === null ? null : children(data)}
    </>
  );
}
