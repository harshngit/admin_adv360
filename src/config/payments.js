/*
 * Payments (admin guide 22 + payments list update). Money is paise (strings in responses).
 * Razorpay ids come masked to their last 6 characters ("****abc123"); phone and email come masked too.
 */

/** Order status → plain words + badge tone. */
export const PAYMENT_STATUS = {
  created: { label: 'Waiting for payment', short: 'Waiting', tone: 'blue', help: 'Started checkout but has not paid yet.' },
  paid: { label: 'Paid, giving the plan', short: 'Paid', tone: 'blue', help: 'Money received; the plan is being switched on.' },
  granted: { label: 'Active', short: 'Active', tone: 'green', help: 'Paid (or free with a coupon) and the plan was given.' },
  failed: { label: 'Payment failed', short: 'Failed', tone: 'red', help: 'The payment attempt did not go through.' },
  expired: { label: 'Not paid (30 min)', short: 'Not paid', tone: 'slate', help: 'Checkout was left for 30 minutes without paying.' },
  refunded: { label: 'Refunded', short: 'Refunded', tone: 'amber', help: 'The money was returned and the plan ended.' },
};
export const STATUS_ORDER = ['granted', 'paid', 'created', 'failed', 'expired', 'refunded'];
export const statusOf = (s) => PAYMENT_STATUS[s] || { label: s || 'Unknown', short: s || 'Unknown', tone: 'slate' };

/** provider filter: razorpay, or coupon-100 (plan given free by a 100% coupon). */
export const PROVIDERS = [
  { value: 'razorpay', label: 'Paid online (Razorpay)' },
  { value: 'coupon-100', label: 'Free with a 100% coupon' },
];

const PAID_VIA = {
  card: 'Card', upi: 'UPI', netbanking: 'Net banking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later',
  razorpay: 'Razorpay', coupon: '100% coupon', 'coupon-100': '100% coupon', none: '100% coupon',
};
export const paidViaLabel = (v) => (v ? PAID_VIA[v] || v.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : null);

/** Ledger kinds → plain sentences for the history timeline. */
export const LEDGER_TEXT = {
  order_created: 'Checkout started',
  payment_captured: 'Payment received',
  payment_failed: 'Payment attempt failed',
  granted: 'Plan given',
  refunded: 'Refunded and plan ended',
  expired: 'Checkout expired without payment',
};

const money = (v) => (v == null || v === '' ? null : Number(v));

/** API order (list item or detail) → numbers for money, old and new fields both filled. */
export function normalizePayment(p) {
  const original = money(p.originalPaise ?? p.pricePaise);
  const final = money(p.finalPaise ?? p.amountPaise);
  return {
    ...p,
    originalPaise: original,
    finalPaise: final,
    pricePaise: original,
    amountPaise: final,
    discountPaise: money(p.discountPaise) ?? (original != null && final != null ? original - final : 0),
    user: p.user ?? (p.userId ? { id: p.userId, name: null } : null),
    plan: p.plan ? { ...p.plan, pricePaise: money(p.plan.pricePaise) } : p.planId ? { id: p.planId, name: p.planName } : null,
    coupon: p.coupon ? { ...p.coupon, discountPaise: money(p.coupon.discountPaise) } : p.couponCode ? { code: p.couponCode } : null,
    refund: p.refund ? { ...p.refund, amountPaise: money(p.refund.amountPaise) } : null,
    subscription: p.subscription ?? null,
    ledger: (p.ledger || []).map((l) => ({ ...l, amountPaise: money(l.amountPaise) })),
  };
}

/** summary: byStatus counts + money totals (all pages, same filters). */
export function normalizeSummary(s) {
  if (!s) return null;
  return {
    byStatus: s.byStatus || {},
    orders: Number(s.orders ?? 0),
    successful: Number(s.successful ?? 0),
    grossPaise: money(s.grossPaise) ?? 0,
    discountPaise: money(s.discountPaise) ?? 0,
    collectedPaise: money(s.collectedPaise) ?? 0,
    refundedPaise: money(s.refundedPaise) ?? 0,
    netPaise: money(s.netPaise) ?? 0,
  };
}

/** One of a user's plans (GET /users/{id}/subscriptions). Reads a few likely field names. */
export function normalizeSubscription(s) {
  const plan = s.plan ?? (s.planId ? { id: s.planId, name: s.planName } : null);
  return {
    ...s,
    plan,
    validFrom: s.validFrom ?? s.from ?? null,
    validUntil: s.validUntil ?? s.until ?? null,
    endedAt: s.endedAt ?? s.ended ?? null,
    pricePaise: money(s.pricePaise ?? s.price),
    paidPaise: money(s.paidPaise ?? s.amountPaise ?? s.paid),
    orderId: s.orderId ?? s.source?.orderId ?? s.order?.id ?? null,
    couponCode: s.couponCode ?? s.source?.couponCode ?? s.coupon?.code ?? null,
    paidVia: s.paidVia ?? s.source?.paidVia ?? null,
  };
}

export const SUBSCRIPTION_STATUS = {
  active: { label: 'Active', tone: 'green' },
  expired: { label: 'Ended (time ran out)', tone: 'slate' },
  ended: { label: 'Ended', tone: 'slate' },
  refunded: { label: 'Ended (refunded)', tone: 'amber' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
  replaced: { label: 'Replaced by a newer plan', tone: 'slate' },
};
export const subscriptionStatusOf = (s) =>
  SUBSCRIPTION_STATUS[s.status] || (s.active ? SUBSCRIPTION_STATUS.active : { label: s.status || 'Ended', tone: 'slate' });

export const PAYMENT_ERRORS = {
  ORDER_NOT_REFUNDABLE: 'Only an active purchase can be refunded. It may already be refunded, or it was never paid.',
  PAYMENTS_NOT_ENABLED: "Online payments are switched off, so this can't be refunded here.",
  PAYMENT_PROVIDER_ERROR: "Razorpay didn't accept the refund. Nothing changed. Please try again later.",
  NOT_FOUND: 'Payment not found.',
  FORBIDDEN: 'Only a Super Admin can see payments.',
};
export const paymentErrorMessage = (err) => PAYMENT_ERRORS[err?.code] || err?.message || 'Something went wrong. Please try again.';
