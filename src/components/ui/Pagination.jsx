import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import Select from './Select';
import { cn } from '../../utils/helpers';

const PAGE_SIZES = [5, 10, 20, 50];

function pageList(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current, current - 1, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

const IconBtn = ({ disabled, onClick, label, children }) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink-2 transition hover:bg-surface-sunk disabled:cursor-not-allowed disabled:opacity-40"
  >
    {children}
  </button>
);

export default function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3 text-sm text-ink-3">
        <span>
          Showing <span className="font-medium text-ink-2">{from}</span>–
          <span className="font-medium text-ink-2">{to}</span> of{' '}
          <span className="font-medium text-ink-2">{total}</span>
        </span>
        <span className="hidden h-4 w-px bg-line sm:block" />
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline">Rows</span>
          <Select
            size="sm"
            aria-label="Rows per page"
            value={String(pageSize)}
            onChange={(v) => onPageSizeChange(Number(v))}
            options={PAGE_SIZES.map(String)}
            className="w-[4.5rem]"
          />
        </div>
      </div>

      <nav className="flex items-center gap-1" aria-label="Pagination">
        <IconBtn label="First page" disabled={page === 1} onClick={() => onPageChange(1)}>
          <ChevronsLeft className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="Previous page" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </IconBtn>
        {pageList(page, totalPages).map((p) =>
          typeof p === 'string' ? (
            <span key={p} className="w-8 text-center text-sm text-ink-3">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                'h-8 min-w-8 rounded-lg px-2 text-sm font-medium transition',
                p === page
                  ? 'bg-navy text-white shadow-card'
                  : 'text-ink-2 hover:bg-surface-sunk',
              )}
            >
              {p}
            </button>
          ),
        )}
        <IconBtn label="Next page" disabled={page === totalPages} onClick={() => onPageChange(page + 1)}>
          <ChevronRight className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="Last page" disabled={page === totalPages} onClick={() => onPageChange(totalPages)}>
          <ChevronsRight className="h-4 w-4" />
        </IconBtn>
      </nav>
    </div>
  );
}
