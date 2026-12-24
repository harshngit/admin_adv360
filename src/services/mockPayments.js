// Demo-backend routes for payments, refunds, CSV export and a user's plans (admin guide 22 + payments list
// update). Used only when VITE_API_URL is unset. Orders are built from the demo coupon uses plus extra checkouts.

const DAY = 864e5;
const MIN = 6e4;
const maskId = (v) => (v ? `****${v.slice(-6)}` : null);
const maskPhone = (p) => (p ? `******${p.replace(/\D/g, '').slice(-4)}` : null);
const maskEmail = (e) => (e ? `${e[0]}***@${e.split('@')[1]}` : null);
const randId = (prefix, n) => `${prefix}_${n.toString(36).toUpperCase().padStart(14, 'X')}`;
const PERIOD_DAYS = { monthly: 30, yearly: 365, one_time: null };
const METHODS = ['upi', 'card', 'upi', 'netbanking', 'wallet', 'upi'];

export function createPaymentsDb({ uuid, plans, users, couponDb }) {
  const iso = (ms) => new Date(ms).toISOString();
  const orders = [];
  const subscriptions = [];
  let seq = 1000;
  const paid = plans.filter((p) => !p.isFree);
  const buyers = users.filter((u) => u.status === 'active');

  /** Adds one order with its ledger and (when granted) a subscription. */
  const add = ({ user, plan, status, at, coupon = null, discount = 0, method }) => {
    seq += 1;
    const original = Number(plan.pricePaise);
    const final = Math.max(0, original - discount);
    const free = final === 0;
    const o = {
      id: uuid(), userId: user.id, planId: plan.id, status, originalPaise: original, discountPaise: discount, finalPaise: final,
      couponId: coupon?.id ?? null, couponCode: coupon?.code ?? null, provider: free ? 'none' : 'razorpay',
      paidVia: free ? 'coupon' : ['paid', 'granted', 'refunded'].includes(status) ? method : null,
      providerOrderId: free ? null : randId('order', seq * 7919), providerPaymentId: null,
      createdAt: iso(at), expiresAt: iso(at + 30 * MIN), paidAt: null, grantedAt: null, failedAt: null, refundedAt: null,
      refund: null, ledger: [],
    };
    const log = (kind, t, ref = null, amount = final) =>
      o.ledger.push({ id: uuid(), kind, amountPaise: amount, currency: 'INR', provider: o.provider, providerRef: ref, createdAt: iso(t) });
    log('order_created', at);
    if (status === 'failed') {
      o.failedAt = iso(at + 3 * MIN);
      log('payment_failed', at + 3 * MIN, randId('pay', seq * 104729));
    }
    if (status === 'expired') log('expired', at + 30 * MIN);
    if (['paid', 'granted', 'refunded'].includes(status)) {
      if (!free) {
        o.providerPaymentId = randId('pay', seq * 104729);
        o.paidAt = iso(at + 2 * MIN);
        log('payment_captured', at + 2 * MIN, o.providerPaymentId);
      }
      if (status !== 'paid') {
        o.grantedAt = iso(at + 2 * MIN);
        log('granted', at + 2 * MIN);
        const days = PERIOD_DAYS[plan.billingPeriod];
        subscriptions.push({
          id: uuid(), userId: user.id, planId: plan.id, orderId: o.id, status: 'active',
          validFrom: o.grantedAt, validUntil: days ? iso(at + 2 * MIN + days * DAY) : null, endedAt: null,
          pricePaise: original, paidPaise: final, couponCode: o.couponCode, paidVia: o.paidVia,
        });
      }
    }
    orders.push(o);
    return o;
  };

  // Every demo coupon use is a granted (or refunded) order.
  couponDb.redemptions.forEach((r, i) => {
    const coupon = couponDb.coupons.find((c) => c.id === r.couponId);
    const o = add({
      user: users.find((u) => u.id === r.userId), plan: plans.find((p) => p.id === r.planId), status: 'granted',
      at: new Date(r.usedAt).getTime() - 2 * MIN, coupon, discount: r.discountPaise, method: METHODS[i % METHODS.length],
    });
    r.orderId = o.id;
    if (r.paymentStatus === 'refunded') refund(o, 'Asked by the user on support chat', new Date(r.usedAt).getTime() + 2 * DAY);
  });

  // Plus checkouts without a coupon, in every state.
  const STATES = ['granted', 'granted', 'granted', 'expired', 'failed', 'granted', 'created', 'granted', 'expired', 'paid', 'granted', 'failed'];
  for (let i = 0; i < 72; i += 1) {
    const status = STATES[i % STATES.length];
    const age = status === 'created' ? (i % 20) * MIN : ((i * 17) % 60) * DAY + i * 37 * MIN;
    add({ user: buyers[(i * 5 + 3) % buyers.length], plan: paid[i % paid.length], status, at: Date.now() - age, method: METHODS[i % METHODS.length] });
  }

  // Time ran out on old subscriptions; a newer purchase replaces an older active one.
  subscriptions.forEach((s) => {
    if (s.status === 'active' && s.validUntil && new Date(s.validUntil) < new Date()) Object.assign(s, { status: 'expired', endedAt: s.validUntil });
  });
  const newestFirst = [...subscriptions].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  const seen = {};
  newestFirst.forEach((s) => {
    if (s.status !== 'active') return;
    if (seen[s.userId]) Object.assign(s, { status: 'replaced', endedAt: seen[s.userId] });
    else seen[s.userId] = s.validFrom;
  });

  function refund(o, reason, at) {
    o.status = 'refunded';
    o.refundedAt = iso(at);
    o.refund = { refundedAt: o.refundedAt, refundId: o.finalPaise ? randId('rfnd', at % 1e9) : null, amountPaise: o.finalPaise, reason };
    o.ledger.push({ id: uuid(), kind: 'refunded', amountPaise: o.finalPaise, currency: 'INR', provider: o.provider, providerRef: o.refund.refundId, createdAt: o.refundedAt });
    const s = subscriptions.find((x) => x.orderId === o.id);
    if (s) Object.assign(s, { status: 'refunded', endedAt: o.refundedAt });
  }

  return { orders, subscriptions, refund };
}

/** Returns a response for the payment routes, or undefined if the path isn't one of them. */
export function handlePayments({ is, body, query, fail, invalid, log, now, page, plans, users, couponDb, payDb }) {
  const { orders, subscriptions } = payDb;
  let m;
  const userOf = (id) => users.find((u) => u.id === id);
  const planOf = (id) => plans.find((p) => p.id === id);

  const view = (o, withLedger = false) => {
    const u = userOf(o.userId);
    const p = planOf(o.planId);
    const s = subscriptions.find((x) => x.orderId === o.id);
    const out = {
      // Old fields, kept for compatibility.
      id: o.id, planId: o.planId, planName: p.name, status: o.status, pricePaise: String(o.originalPaise), discountPaise: String(o.discountPaise),
      amountPaise: String(o.finalPaise), currency: 'INR', couponCode: o.couponCode, provider: o.provider, expiresAt: o.expiresAt,
      paidAt: o.paidAt, grantedAt: o.grantedAt, refundedAt: o.refundedAt, createdAt: o.createdAt, userId: o.userId,
      providerOrderId: maskId(o.providerOrderId), providerPaymentId: maskId(o.providerPaymentId),
      // New fields.
      originalPaise: String(o.originalPaise), finalPaise: String(o.finalPaise), failedAt: o.failedAt, paidVia: o.paidVia,
      user: { id: u.id, name: u.fullName, role: u.role, phone: maskPhone(u.phone), email: maskEmail(u.email) },
      plan: { id: p.id, name: p.name, period: p.billingPeriod, audience: p.audience, pricePaise: String(o.originalPaise) },
      coupon: o.couponId ? { id: o.couponId, code: o.couponCode, discountPaise: String(o.discountPaise) } : null,
      subscription: s ? { id: s.id, status: s.status, active: s.status === 'active', validFrom: s.validFrom, validUntil: s.validUntil, endedAt: s.endedAt } : null,
      refund: o.refund ? { ...o.refund, refundId: maskId(o.refund.refundId), amountPaise: String(o.refund.amountPaise) } : null,
    };
    if (withLedger) out.ledger = o.ledger.map((l) => ({ ...l, amountPaise: String(l.amountPaise), providerRef: maskId(l.providerRef) }));
    return out;
  };

  const filtered = () => {
    const fields = [];
    if (query.status && !['created', 'paid', 'granted', 'failed', 'refunded', 'expired'].includes(query.status)) fields.push({ path: 'status', message: 'Unknown status.' });
    if (query.audience && !['client', 'advocate'].includes(query.audience)) fields.push({ path: 'audience', message: 'client or advocate.' });
    if (query.provider && !['razorpay', 'coupon-100'].includes(query.provider)) fields.push({ path: 'provider', message: 'razorpay or coupon-100.' });
    if (query.limit !== undefined && !(Number(query.limit) >= 1 && Number(query.limit) <= 100)) fields.push({ path: 'limit', message: 'From 1 to 100.' });
    if (fields.length) return { fields };
    let list = orders;
    if (query.status) list = list.filter((o) => o.status === query.status);
    if (query.from) list = list.filter((o) => o.createdAt >= new Date(query.from).toISOString());
    if (query.to) list = list.filter((o) => o.createdAt < new Date(query.to).toISOString());
    if (query.planId) list = list.filter((o) => o.planId === query.planId);
    if (query.couponId) list = list.filter((o) => o.couponId === query.couponId);
    if (query.couponCode) list = list.filter((o) => (o.couponCode || '').toLowerCase() === String(query.couponCode).toLowerCase());
    if (query.userId) list = list.filter((o) => o.userId === query.userId);
    if (query.audience) list = list.filter((o) => userOf(o.userId).role === query.audience);
    if (query.provider) list = list.filter((o) => o.provider === (query.provider === 'coupon-100' ? 'none' : 'razorpay'));
    if (query.q) {
      const t = String(query.q).toLowerCase();
      const digits = t.replace(/\D/g, '');
      list = list.filter((o) => {
        const u = userOf(o.userId);
        return (u.fullName || '').toLowerCase().includes(t) || (u.email || '').toLowerCase().includes(t) || (digits.length >= 3 && (u.phone || '').replace(/\D/g, '').includes(digits));
      });
    }
    return { list: [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
  };

  if (is('GET', '/payments')) {
    const { list, fields } = filtered();
    if (fields) return invalid(fields);
    const ok = list.filter((o) => ['paid', 'granted', 'refunded'].includes(o.status));
    const sum = (arr, k) => arr.reduce((s, o) => s + o[k], 0);
    const byStatus = Object.fromEntries(['created', 'paid', 'granted', 'failed', 'refunded', 'expired'].map((s) => [s, list.filter((o) => o.status === s).length]));
    const collected = sum(ok, 'finalPaise');
    const refunded = list.filter((o) => o.status === 'refunded').reduce((s, o) => s + o.refund.amountPaise, 0);
    log('payment.list', 'payment', null);
    return {
      ...page(list.map((o) => view(o)), { ...query, limit: query.limit || 50 }),
      summary: {
        byStatus, orders: list.length, successful: ok.length,
        grossPaise: String(sum(ok, 'originalPaise')), discountPaise: String(sum(ok, 'discountPaise')),
        collectedPaise: String(collected), refundedPaise: String(refunded), netPaise: String(collected - refunded),
      },
    };
  }

  if (is('GET', '/payments/export.csv')) {
    const { list, fields } = filtered();
    if (fields) return invalid(fields);
    // Cells starting with = + - @ are prefixed with ' so spreadsheets don't run them as formulas.
    const cell = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const head = ['id', 'created_at', 'status', 'user_name', 'user_role', 'plan', 'original_paise', 'discount_paise', 'final_paise', 'coupon_code', 'provider', 'paid_via', 'paid_at', 'refunded_at'];
    const rows = list.slice(0, 5000).map((o) => {
      const v = view(o);
      return [v.id, v.createdAt, v.status, v.user.name, v.user.role, v.plan.name, v.originalPaise, v.discountPaise, v.finalPaise, v.couponCode, v.provider, v.paidVia, v.paidAt, v.refundedAt].map(cell).join(',');
    });
    log('payment.export', 'payment', null, { rows: rows.length });
    return [head.join(','), ...rows].join('\n');
  }

  if ((m = is('GET', '/payments/:id'))) {
    const o = orders.find((x) => x.id === m.id);
    if (!o) return fail(404, 'NOT_FOUND', 'Payment not found.');
    log('payment.view', 'payment', o.id);
    return view(o, true);
  }

  if ((m = is('POST', '/payments/:id/refund'))) {
    const o = orders.find((x) => x.id === m.id);
    if (!o) return fail(404, 'NOT_FOUND', 'Payment not found.');
    const reason = String(body?.reason || '').trim();
    if (reason.length < 3 || reason.length > 300) return invalid([{ path: 'reason', message: 'Write 3 to 300 characters.' }]);
    if (o.status !== 'granted') return fail(409, 'ORDER_NOT_REFUNDABLE', 'Only an active purchase can be refunded.');
    payDb.refund(o, reason, Date.parse(now()));
    const r = couponDb.redemptions.find((x) => x.orderId === o.id);
    if (r) r.paymentStatus = 'refunded';
    log('payment.refund', 'payment', o.id);
    return view(o, true);
  }

  if ((m = is('GET', '/users/:id/subscriptions'))) {
    if (!userOf(m.id)) return fail(404, 'NOT_FOUND', 'User not found.');
    const items = subscriptions
      .filter((s) => s.userId === m.id)
      .sort((a, b) => b.validFrom.localeCompare(a.validFrom))
      .map((s) => {
        const p = planOf(s.planId);
        return {
          id: s.id, plan: { id: p.id, name: p.name, period: p.billingPeriod, audience: p.audience }, status: s.status, active: s.status === 'active',
          validFrom: s.validFrom, validUntil: s.validUntil, endedAt: s.endedAt, pricePaise: String(s.pricePaise), paidPaise: String(s.paidPaise),
          orderId: s.orderId, couponCode: s.couponCode, paidVia: s.paidVia,
        };
      });
    log('user.subscriptions.view', 'user', m.id);
    return page(items, { ...query, limit: query.limit || 20 });
  }

  return undefined;
}
