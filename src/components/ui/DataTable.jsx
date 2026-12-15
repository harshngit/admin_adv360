import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from 'lucide-react';
import KebabMenu from './KebabMenu';
import { cn } from '../../utils/helpers';

const HIDE = { lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell', '2xl': 'hidden 2xl:table-cell' };

/**
 * Generic table with sortable headers, row selection and a kebab menu per row.
 * columns: [{ key, label, render?: (row) => node, sortable?: bool, className?, hideBelow?: 'lg' | 'xl' | '2xl' }]
 * hideBelow hides a low-priority column on narrower screens so the table never needs to scroll sideways.
 */
export default function DataTable({
  columns,
  rows,
  sort,
  onSort,
  selectable = false,
  selected = [],
  onToggle,
  onToggleAll,
  rowMenu,
  onRowClick,
  emptyText = 'No records found',
  loading = false,
  canSelect = () => true, // rows that can't be selected get a disabled checkbox
}) {
  const colSpan = columns.length + (selectable ? 1 : 0) + (rowMenu ? 1 : 0);
  const selectableRows = rows.filter(canSelect);
  const allChecked = selectableRows.length > 0 && selectableRows.every((r) => selected.includes(r.id));
  const someChecked = rows.some((r) => selected.includes(r.id));

  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-surface-sunk/60 text-left">
            {selectable && (
              <th className="w-10 py-3 pr-1 pl-4">
                <input
                  type="checkbox"
                  aria-label="Select all rows on this page"
                  checked={allChecked}
                  ref={(el) => el && (el.indeterminate = someChecked && !allChecked)}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded border-line-strong accent-navy"
                />
              </th>
            )}
            {columns.map((col) => {
              const active = sort?.key === col.key;
              const sortable = col.sortable !== false && onSort;
              return (
                <th
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap px-3 py-3 text-xs font-semibold uppercase tracking-wide text-ink-3 first:pl-4',
                    HIDE[col.hideBelow],
                    col.className,
                  )}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={cn('inline-flex items-center gap-1 hover:text-ink', active && 'text-ink')}
                    >
                      {col.label}
                      {active ? (
                        sort.dir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
            {rowMenu && <th className="w-12 px-2 py-3" aria-label="Actions" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading && rows.length === 0 ? (
            Array.from({ length: 6 }, (_, i) => (
              <tr key={`sk-${i}`}>
                <td colSpan={colSpan} className="px-4 py-3.5">
                  <div className="h-4 animate-pulse rounded bg-surface-sunk" style={{ width: `${88 - (i % 3) * 14}%` }} />
                </td>
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={colSpan}>
                <div className="flex flex-col items-center justify-center gap-2 py-16 text-ink-3">
                  <Inbox className="h-10 w-10" strokeWidth={1.5} />
                  <p className="text-sm">{emptyText}</p>
                </div>
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const isSelected = selected.includes(row.id);
              return (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={cn(
                    'transition-colors',
                    onRowClick && 'cursor-pointer',
                    isSelected ? 'bg-navy-soft/60' : 'hover:bg-surface-sunk/60',
                  )}
                >
                  {selectable && (
                    <td className="py-3 pr-1 pl-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${row.id}`}
                        checked={isSelected}
                        disabled={!canSelect(row)}
                        onChange={() => onToggle(row.id)}
                        className="h-4 w-4 cursor-pointer rounded border-line-strong accent-navy disabled:cursor-not-allowed disabled:opacity-30"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className={cn('whitespace-nowrap px-3 py-3 text-ink-2 first:pl-4', HIDE[col.hideBelow], col.className)}>
                      {col.render ? col.render(row) : (row[col.key] ?? '—')}
                    </td>
                  ))}
                  {rowMenu && (
                    <td className="px-2 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <KebabMenu items={rowMenu(row)} />
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
