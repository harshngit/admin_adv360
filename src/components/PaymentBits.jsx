import Badge from './ui/Badge';
import ReasonDialog from './ui/ReasonDialog';
import { formatRupees } from '../config/plans';
import { PAYMENT_ERRORS, statusOf } from '../config/payments';

/* Small pieces shared by the payments list, the payment page and the user's plans pop-up. */

export function PaymentStatus({ status, short }) {
  const s = statusOf(status);
  return (
    <Badge tone={s.tone} className="cursor-help" dot>
      <span title={s.help}>{short ? s.short : s.label}</span>
    </Badge>
  );
}

/** Buyer name with a client / advocate tag and masked contact. */
export function Buyer({ user, compact }) {
  if (!user) return <span className="text-ink-4">—</span>;
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-2 font-medium text-ink">
        <span className="truncate">{user.name || 'Unnamed user'}</span>
        {user.role && (
          <Badge tone={user.role === 'advocate' ? 'brass' : 'slate'} dot={false}>
            {user.role === 'advocate' ? 'Advocate' : 'Client'}
          </Badge>
        )}
      </p>
      {!compact && <p className="truncate text-xs text-ink-3">{[user.phone, user.email].filter(Boolean).join(' · ')}</p>}
    </div>
  );
}

/** "₹159.20" with the original price struck through when a coupon took something off. */
export function Paid({ original, final }) {
  const discounted = original != null && final != null && final < original;
  return (
    <span className="whitespace-nowrap">
      <span className="font-medium text-ink">{final === 0 ? 'Free' : formatRupees(final)}</span>
      {discounted && <span className="ml-1.5 text-xs text-ink-4 line-through">{formatRupees(original)}</span>}
    </span>
  );
}

/**
 * Full refund with a required reason (3–300). onSubmit(reason) returns a promise.
 * A ₹0 order (100% coupon) only ends the plan; there is no money to return.
 */
export function RefundDialog({ payment, open, onClose, onSubmit }) {
  const free = payment?.finalPaise === 0;
  const amount = formatRupees(payment?.finalPaise);
  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      title={free ? 'End this free plan?' : `Refund ${amount} in full?`}
      subtitle="This can't be undone."
      label="Why is this being refunded?"
      placeholder="e.g. Asked by the user on support chat"
      hint="Saved with the payment and in the audit log."
      min={3}
      max={300}
      tone="danger"
      confirmLabel={free ? 'End the plan' : `Refund ${amount}`}
      onSubmit={onSubmit}
      errorMessages={PAYMENT_ERRORS}
    >
      <div className="space-y-2 rounded-xl bg-oxblood-soft px-4 py-3 text-sm text-oxblood">
        <p>
          {payment?.user?.name || 'This person'}’s <span className="font-semibold">{payment?.plan?.name}</span> plan ends straight away.
        </p>
        <p>
          {free
            ? 'They got it free with a 100% coupon, so no money goes back.'
            : `${amount} goes back to them through Razorpay. It usually reaches their account in 5–7 working days.`}
        </p>
      </div>
    </ReasonDialog>
  );
}
