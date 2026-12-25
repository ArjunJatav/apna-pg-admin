import React, { useEffect, useMemo, useState } from 'react';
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
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const pagedRows = useMemo(
    () => rows.slice((page - 1) * pageSize, page * pageSize),
    [rows, page],
  );

  useEffect(() => {
    setPage(1);
  }, [rows]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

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
            pagedRows.map(row => (
              <tr key={getRowKey(row)}>
                {columns.map(col => (
                  <td key={col.key} className={col.cellClassName} data-label={`${col.header}: `}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {rows.length > pageSize ? (
        <div className="data-table-pagination" aria-label="Table pagination">
          <span>Page {page} of {pageCount}</span>
          <div>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              disabled={page === 1}
              onClick={() => setPage(current => Math.max(1, current - 1))}>
              Previous
            </button>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              disabled={page === pageCount}
              onClick={() => setPage(current => Math.min(pageCount, current + 1))}>
              Next
            </button>
          </div>
        </div>
      ) : null}
    </GlassCard>
  );
}
