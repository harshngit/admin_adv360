import { cn } from '../../utils/helpers';

const VARIANTS = {
  primary: 'bg-navy text-white shadow-card hover:bg-navy/90',
  secondary: 'border border-line-strong bg-surface text-ink-2 shadow-card hover:bg-surface-sunk hover:text-ink',
  danger: 'bg-oxblood text-white shadow-card hover:bg-oxblood-deep',
  ghost: 'text-ink-2 hover:bg-surface-sunk hover:text-ink',
};

export default function Button({ variant = 'primary', icon: Icon, className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 focus-visible:ring-offset-1 focus-visible:ring-offset-paper disabled:opacity-50',
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}
