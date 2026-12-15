import { cn } from '../../utils/helpers';

// Tone names are kept stable for the resource configs; they map onto the brand palette.
// red = oxblood (emergency/danger), violet = brass (premium/top roles), blue = navy.
const TONES = {
  green: 'bg-green-soft text-green ring-green/20',
  amber: 'bg-amber-soft text-amber ring-amber/20',
  red: 'bg-oxblood-soft text-oxblood ring-oxblood/20',
  blue: 'bg-navy-soft text-navy ring-navy/15',
  violet: 'bg-brass-soft text-brass ring-brass/25',
  slate: 'bg-surface-sunk text-ink-2 ring-line-strong/70',
};
TONES.oxblood = TONES.red;
TONES.navy = TONES.blue;
TONES.brass = TONES.violet;

// Maps every status/label used in the app to a colour.
const STATUS_TONE = {
  Verified: 'brass', Active: 'green', Resolved: 'green', Approved: 'green', Published: 'green',
  Confirmed: 'green', Done: 'green', Disposed: 'slate', Responded: 'blue', Premium: 'brass',
  Pending: 'amber', 'On hold': 'amber', Draft: 'amber', 'In progress': 'blue', Tentative: 'amber',
  'Grace period': 'amber', Adjourned: 'amber', Reserved: 'blue', Submitted: 'blue', Invited: 'blue',
  Open: 'blue', 'Needs change': 'amber',
  Rejected: 'red', Suspended: 'red', Escalated: 'red', Expired: 'red', Removed: 'red',
  Cancelled: 'slate', Inactive: 'slate', 'False alarm': 'slate', Dismissed: 'slate',
  'Not started': 'slate', 'Repealed (reference)': 'slate', Free: 'slate',
  'Super Admin': 'navy', Verifier: 'slate', Moderator: 'slate',
  A: 'red', B: 'amber', C: 'blue',
};

export default function Badge({ children, tone, dot = true, className }) {
  const t = tone || STATUS_TONE[children] || 'slate';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[t],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}
