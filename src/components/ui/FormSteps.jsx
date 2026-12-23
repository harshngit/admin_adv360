import { Lightbulb } from 'lucide-react';
import { cn } from '../../utils/helpers';

/* Building blocks for the guided, plain-language forms (plans, coupons). */

/** Numbered section of a guided form. */
export function Step({ n, title, hint, children }) {
  return (
    <section className="border-b border-line pb-6 last:border-0 last:pb-0">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-white">{n}</span>
        <div>
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}
        </div>
      </div>
      <div className="sm:pl-9">{children}</div>
    </section>
  );
}

/** Big tappable radio card. */
export function ChoiceCard({ selected, onClick, icon: Icon, title, text, disabled }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex flex-1 items-start gap-3 rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed',
        selected ? 'border-navy bg-navy-soft ring-1 ring-navy' : 'border-line-strong hover:bg-surface-sunk',
        disabled && !selected && 'opacity-50',
      )}
    >
      {Icon && <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', selected ? 'text-navy' : 'text-ink-3')} />}
      <span>
        <span className={cn('block text-sm font-semibold', selected ? 'text-navy' : 'text-ink')}>{title}</span>
        {text && <span className="mt-0.5 block text-xs leading-5 text-ink-3">{text}</span>}
      </span>
    </button>
  );
}

/** Small pill switch. options: [{ value, label }] */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-lg bg-surface-sunk p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition',
            value === o.value ? 'bg-surface text-navy shadow-card' : 'text-ink-3 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Amber "worth knowing" line. */
export function Note({ children, className }) {
  return (
    <p className={cn('flex items-start gap-2 rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber', className)}>
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Icon-only button with a tooltip, for card footers. */
export function IconButton({ label, icon: Icon, danger, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        'rounded-lg p-1.5 text-ink-3 transition disabled:pointer-events-none disabled:opacity-40',
        danger ? 'hover:bg-oxblood-soft hover:text-oxblood' : 'hover:bg-surface-sunk hover:text-ink',
      )}
      {...props}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

/** "Good to know" list of plain-language rules. */
export function Tips({ items }) {
  return (
    <ul className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
      {items.map((t) => (
        <li key={t} className="flex items-start gap-2.5 text-sm leading-6 text-ink-2">
          <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-brass" />
          {t}
        </li>
      ))}
    </ul>
  );
}
