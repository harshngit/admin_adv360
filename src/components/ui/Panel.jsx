import { AlertCircle, Loader2, RotateCw } from 'lucide-react';
import Button from './Button';
import { cn } from '../../utils/helpers';

/** White card on the paper background. */
export default function Panel({ title, subtitle, action, children, className }) {
  return (
    <section className={cn('rounded-2xl border border-card-edge bg-surface shadow-card', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
          <div>
            {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Inline error with an optional retry, for a failed request. */
export function ErrorState({ error, onRetry, className }) {
  if (!error) return null;
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-xl bg-oxblood-soft px-4 py-3 text-sm text-oxblood', className)}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">
        {error.message}
        {error.status === 403 && ' Ask a Super Admin if you need access.'}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium hover:underline">
          <RotateCw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

/** Footer for cursor-paginated lists. */
export function LoadMore({ count, hasMore, loading, onLoadMore, noun = 'records' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-3">
      <span>
        Showing <span className="font-medium text-ink-2">{count}</span> {noun}
        {hasMore ? '' : count ? ' · end of list' : ''}
      </span>
      {hasMore && (
        <Button variant="secondary" onClick={onLoadMore} disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Load more
        </Button>
      )}
    </div>
  );
}

/** Multi-select as pill checkboxes. options: [{ value, label }] */
export function CheckboxGroup({ label, options, value = [], onChange, error, required }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-medium text-ink-2">
        {label}
        {required && <span className="ml-0.5 text-oxblood">*</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <label
              key={o.value}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition select-none',
                on ? 'border-navy/40 bg-navy-soft font-medium text-navy' : 'border-line-strong text-ink-2 hover:bg-surface-sunk',
              )}
            >
              <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="h-3.5 w-3.5 accent-navy" />
              {o.label}
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1 text-xs text-oxblood">{error}</p>}
    </fieldset>
  );
}

/** Label/value grid for detail views. items: [[label, value, { full, mono }]] */
export function DetailList({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items
        .filter(Boolean)
        .map(([label, value, opts = {}]) => (
          <div key={label} className={cn(opts.full && 'sm:col-span-2')}>
            <dt className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</dt>
            <dd className={cn('mt-1 text-sm break-words text-ink', opts.mono && 'font-mono text-xs')}>
              {value === '' || value == null ? <span className="text-ink-4">—</span> : value}
            </dd>
          </div>
        ))}
    </dl>
  );
}
