import { initials } from '../../utils/helpers';

// No oxblood here: red is kept for emergencies.
const COLORS = [
  'bg-navy-soft text-navy', 'bg-green-soft text-green', 'bg-amber-soft text-amber',
  'bg-brass-soft text-brass', 'bg-surface-sunk text-ink-2',
];

const colorFor = (name = '') => COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];

export function Avatar({ name, size = 'h-9 w-9 text-xs' }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${size} ${colorFor(name)}`}>
      {initials(name)}
    </span>
  );
}

export default function PersonCell({ name, sub }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name}</p>
        {sub && <p className="truncate text-xs text-ink-3">{sub}</p>}
      </div>
    </div>
  );
}
