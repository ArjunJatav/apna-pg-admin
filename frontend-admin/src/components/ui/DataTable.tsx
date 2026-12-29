import React, { useState } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { GlassCard } from '@/components/ui/GlassCard';

const PAGE_SIZE = 8;

export interface TableColumn<T> {
  header: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

interface PagerProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}

function Pager({ page, pageCount, onChange }: PagerProps): React.JSX.Element | null {
  if (pageCount <= 1) return null;
  return (
    <div className="data-table-pagination" aria-label="Table pages">
      <span>
        Page {page} of {pageCount}
      </span>
      <div>
        <ActionButton disabled={page === 1} onAction={() => onChange(page - 1)}>
          Previous
        </ActionButton>
        <ActionButton disabled={page === pageCount} onAction={() => onChange(page + 1)}>
          Next
        </ActionButton>
      </div>
    </div>
  );
}

interface DataTableProps<T> {
  title: string;
  rows: T[];
  columns: TableColumn<T>[];
  headerAction?: React.ReactNode;
  emptyMessage?: string;
  /** Set when the server splits the pages; `rows` is then one page. */
  serverPager?: PagerProps;
}

/** A table that splits long lists into pages and becomes cards on phones. */
export function DataTable<T extends { id: string }>({
  title,
  rows,
  columns,
  headerAction,
  emptyMessage = 'Nothing here yet.',
  serverPager,
}: DataTableProps<T>): React.JSX.Element {
  const [chosenPage, setChosenPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  // A filter can leave fewer pages than the one that was open.
  const page = Math.min(chosenPage, pageCount);
  const visibleRows = serverPager ? rows : rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <GlassCard className="glass-table-wrap">
      <div className="table-header-row">
        <h2 className="section-title">{title}</h2>
        {headerAction}
      </div>
      {rows.length === 0 ? (
        <p className="empty-state">{emptyMessage}</p>
      ) : (
        <div className="table-scroll">
          <table className="glass-table">
            <thead>
              <tr>
                {columns.map(column => (
                  <th key={column.header} scope="col">
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(row => (
                <tr key={row.id}>
                  {columns.map(column => (
                    <td
                      key={column.header}
                      className={column.cellClassName}
                      data-label={column.header}>
                      <div>{column.render(row)}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager {...(serverPager ?? { page, pageCount, onChange: setChosenPage })} />
    </GlassCard>
  );
}
