/*
 * Discount coupons (admin guide, module 22 §2e). Fixed values and caps are paise; percent is 1–100.
 * Dates are picked as India dates and sent as UTC: a coupon starts at 00:00 IST on its first day
 * and stops at 00:00 IST the day after its last day.
 */
import { formatRupees } from './plans';

const IST_OFFSET = 330 * 60000;

export const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;
export const MAX_TOTAL_USES = 1_000_000;
export const MAX_USES_PER_PERSON = 1000;

/** 'YYYY-MM-DD' (an India date) → ISO UTC instant of 00:00 IST that day (+ addDays). */
export function istDayStart(date, addDays = 0) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + addDays) - IST_OFFSET).toISOString();
}

/** ISO instant → the India date it falls on, as 'YYYY-MM-DD'. */
export const istDateOf = (iso) => new Date(new Date(iso).getTime() + IST_OFFSET).toISOString().slice(0, 10);

/** validTo (exclusive) → the last India date the coupon works. */
export const lastIstDayOf = (validTo) => istDateOf(new Date(new Date(validTo).getTime() - 1).toISOString());

/** Today's India date, for date-picker minimums. */
export const todayIst = () => istDateOf(new Date().toISOString());

/** ISO or 'YYYY-MM-DD' → "1 Jan 2027" in India time. */
export function formatIstDate(value) {
  if (!value) return '';
  const iso = value.length === 10 ? istDayStart(value) : value;
  return new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
}

/** "20% off, up to ₹100" / "₹50 off" */
export function describeDiscount(c) {
  if (c.kind === 'percent') {
    const cap = c.maxDiscountPaise ? `, up to ${formatRupees(c.maxDiscountPaise)}` : '';
    return `${c.value || '…'}% off${cap}`;
  }
  return c.value ? `${formatRupees(c.value)} off` : '… off';
}

/** What someone pays for a plan of `pricePaise` with this coupon (same maths as the server: percent rounds down). */
export function priceAfter(c, pricePaise) {
  const value = Number(c.value) || 0;
  let off = c.kind === 'percent' ? Math.floor((pricePaise * value) / 100) : value;
  if (c.kind === 'percent' && c.maxDiscountPaise) off = Math.min(off, c.maxDiscountPaise);
  return Math.max(0, pricePaise - off);
}

/** "Works 1 Jan – 30 Jan 2027", "Works from 1 Jan 2027", "Works any time" */
export function describeDates(c) {
  const from = c.validFrom ? formatIstDate(c.validFrom) : null;
  const to = c.validTo ? formatIstDate(lastIstDayOf(c.validTo)) : null;
  if (from && to) return `${from} to ${to}`;
  if (from) return `From ${from}, no end date`;
  if (to) return `Until ${to}`;
  return 'Any time, no end date';
}

/** Where a coupon stands right now, in plain words. */
export function couponStatus(c, now = Date.now()) {
  if (!c.isActive) return { key: 'off', label: 'Turned off', tone: 'slate' };
  if (c.validTo && now >= new Date(c.validTo).getTime()) return { key: 'ended', label: 'Ended', tone: 'slate' };
  if (c.totalLimit && c.usedCount >= c.totalLimit) return { key: 'used', label: 'All used up', tone: 'amber' };
  if (c.validFrom && now < new Date(c.validFrom).getTime()) return { key: 'scheduled', label: 'Starts later', tone: 'blue' };
  return { key: 'live', label: 'Working now', tone: 'green' };
}

/** Suggests a readable code like "SAVE-7KQ2". No 0/O or 1/I to avoid mix-ups. */
export function suggestCode(prefix = 'SAVE') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i += 1) s += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${s}`;
}

/** ISO → "23 Dec 2026, 3:45 pm" in India time. */
export const formatIstDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

const money = (v) => (v == null ? null : Number(v));

/** API coupon → numbers for money fields. assignedTo: { id, name, enrolmentNo } | null ("Given to"). */
export const normalizeCoupon = (c) => ({
  ...c,
  maxDiscountPaise: money(c.maxDiscountPaise),
  usedCount: Number(c.usedCount ?? 0),
  remainingUses: c.remainingUses ?? null,
  totalDiscountGivenPaise: money(c.totalDiscountGivenPaise) ?? 0,
  lastUsedAt: c.lastUsedAt ?? null,
  assignedTo: c.assignedTo ?? null,
});

/** One use of a coupon. paymentStatus: granted | refunded (refunded uses still count). */
export const normalizeRedemption = (r) => ({
  ...r,
  originalPaise: money(r.originalPaise),
  discountPaise: money(r.discountPaise),
  finalPaise: money(r.finalPaise),
});

export const COUPON_ERRORS = {
  COUPON_CODE_TAKEN: 'This code is already used by another coupon. Try a different one.',
  COUPON_ASSIGNEE_NOT_ADVOCATE: 'A coupon can only be given to an advocate account. Pick an advocate from the list.',
  NOT_FOUND: 'This coupon no longer exists. Refresh the page.',
  FORBIDDEN: 'Only a Super Admin can manage coupons.',
};
export const couponErrorMessage = (err) => COUPON_ERRORS[err?.code] || err?.message || 'Something went wrong. Please try again.';
