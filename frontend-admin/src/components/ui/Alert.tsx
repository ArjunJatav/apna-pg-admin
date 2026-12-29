import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlertProps {
  tone?: 'error' | 'success';
  children: React.ReactNode;
}

export function Alert({ tone = 'error', children }: AlertProps): React.JSX.Element {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle2;
  return (
    <div className={`auth-alert auth-alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={16} />
      <span>{children}</span>
    </div>
  );
}
