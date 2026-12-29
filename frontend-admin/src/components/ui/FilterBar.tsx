import React from 'react';
import type { Option } from '@/components/ui/Field';

interface FilterBarProps<T extends string> {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
}

/** A row of pills where one is chosen, used for tabs and filters. */
export function FilterBar<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterBarProps<T>): React.JSX.Element {
  return (
    <div className="section-filter-bar" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={`glass-pill action-btn-sm ${option.value === value ? 'active' : ''}`}
          onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
