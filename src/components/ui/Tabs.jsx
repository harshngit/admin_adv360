import { cn } from '../../utils/helpers';

/** Underlined status tabs on top of a panel. tabs: [{ value, label, count? }] */
export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-line px-4 pt-3" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value || '__all'}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            '-mb-px flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-medium whitespace-nowrap transition',
            value === t.value ? 'border-navy text-navy' : 'border-transparent text-ink-3 hover:text-ink',
          )}
        >
          {t.label}
          {t.count > 0 && (
            <span className={cn('rounded-full px-2 py-0.5 text-xs', value === t.value ? 'bg-navy-soft text-navy' : 'bg-surface-sunk text-ink-3')}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
