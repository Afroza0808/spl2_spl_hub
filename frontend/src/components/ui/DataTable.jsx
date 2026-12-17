import { cn } from '../../utils/cn.js';
import EmptyState from './EmptyState.jsx';

// columns: [{ key, header, render?(row), align?: 'left'|'right', className? }]
// Header row slate-200, 13px dense cells, skeleton rows while loading (Blueprint G.6).
export default function DataTable({
  columns,
  rows = [],
  rowKey = 'id',
  loading = false,
  emptyTitle = 'Nothing to show',
  emptyMessage,
  caption,
}) {
  if (!loading && rows.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }
  return (
    <div className="overflow-x-auto rounded-md border border-slate-300 bg-white">
      <table className="w-full border-collapse text-[13px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="bg-slate-200">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600',
                  col.align === 'right' && 'text-right',
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 3 }, (_, i) => (
                <tr
                  key={`sk-${i}`}
                  data-testid="skeleton-row"
                  className="border-t border-slate-200"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-3">
                      <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr key={row[rowKey]} className="border-t border-slate-200 hover:bg-slate-50">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'px-3 py-2.5',
                        col.align === 'right' && 'text-right',
                        col.className,
                      )}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
