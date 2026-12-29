import React from 'react';

interface FiguresProps {
  items: { label: string; value: React.ReactNode; isNegative?: boolean }[];
}

/** A row of small figures with labels. */
export function Figures({ items }: FiguresProps): React.JSX.Element {
  return (
    <div className="billing-summary-grid">
      {items.map(item => (
        <div key={item.label}>
          <span>{item.label}</span>
          <strong className={item.isNegative ? 'text-negative' : undefined}>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}
