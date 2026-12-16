import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

export interface TableColumn<T> {
  key: string;
  header: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  title: string;
  rows: T[];
  columns: Array<TableColumn<T>>;
  getRowKey: (row: T) => string;
  headerAction?: React.ReactNode;
  emptyMessage?: string;
}

/** Reusable glass-styled data table with typed column definitions and empty state. */
export function DataTable<T>({
  title,
  rows,
  columns,
  getRowKey,
  headerAction,
  emptyMessage = 'No matching records found.',
}: DataTableProps<T>): React.JSX.Element {
  return (
    <GlassCard className="glass-table-wrap">
      <div className="table-header-row">
        <h2 className="section-title">{title}</h2>
        {headerAction ?? null}
      </div>
      <table className="glass-table">
        <thead>
          <tr>
            {columns.map(col => (
              <th key={col.key} scope="col">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="empty-state">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map(row => (
              <tr key={getRowKey(row)}>
                {columns.map(col => (
                  <td key={col.key} className={col.cellClassName}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </GlassCard>
  );
}
