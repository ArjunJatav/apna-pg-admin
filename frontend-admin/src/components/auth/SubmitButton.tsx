import React from 'react';
import { ArrowRight } from 'lucide-react';

interface SubmitButtonProps {
  isBusy: boolean;
  children: React.ReactNode;
}

export function SubmitButton({ isBusy, children }: SubmitButtonProps): React.JSX.Element {
  return (
    <button type="submit" className="primary-btn auth-submit-btn" disabled={isBusy}>
      <span>{isBusy ? 'Please wait…' : children}</span>
      <ArrowRight size={16} />
    </button>
  );
}
