// Demo-backend routes for subscription plans and coupons (admin guide, module 22). Used only when VITE_API_URL is unset.
import { featuresFor, MAX_LIMIT, MAX_PRICE_PAISE, SUGGESTED_FREE } from '../config/plans';

const PERIODS = ['monthly', 'yearly', 'one_time'];
const AUDIENCES = ['client', 'advocate'];

export function createPlansDb({ uuid }) {
  const at = '2026-12-01T09:00:00.000Z';
  const plan = (audience, name, description, pricePaise, entitlements, sortOrder, activeSubscribers = 0, billingPeriod = 'monthly') => ({
    id: uuid(), name, description, pricePaise: String(pricePaise), currency: 'INR', billingPeriod, audience, entitlements,
    isFree: pricePaise === 0, sortOrder, isActive: true, archivedAt: null, activeSubscribers, createdAt: at, updatedAt: at,
  });
  return [
    plan('client', 'Free', 'Included with every client account.', 0, { ...SUGGESTED_FREE.client }, 0),
    plan('client', 'Basic', 'More requests and storage', 19900, { consultationRequestsPerMonth: 20, openRequestsPerMonth: 10, storageMb: 2000 }, 10, 42),
    plan('client', 'Plus', 'For people with an ongoing matter', 49900, { consultationRequestsPerMonth: null, openRequestsPerMonth: 30, storageMb: null }, 20, 9),
    plan('advocate', 'Free', 'Included with every advocate account.', 0, { ...SUGGESTED_FREE.advocate }, 0),
    plan('advocate', 'Practice', 'For a growing practice', 99900, {
      activeCasesMax: 200, jobPostsPerMonth: 5, proxyRequestsPerMonth: 20, videoPostsPerMonth: 10, storageMb: 10000, creditsIncluded: 0,
      linkedCourtCasesMax: 50, courtRefreshesPerMonth: 60, courtCaseSearchesPerMonth: 30, courtOrderDownloadsPerMonth: 10,
      actSectionLookupsPerMonth: null, orderAiSummariesPerMonth: 10, firPdfDownloadsPerMonth: 5,
    }, 10, 17),
  ];
}

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

/** Same rules as the API: only catalog keys of the audience, 0–1,000,000 or null, credits fixed at 0. */
function checkEntitlements(audience, ent, fields) {
  if (ent == null) return {};
  if (typeof ent !== 'object') {
    fields.push({ path: 'entitlements', message: 'Must be an object.' });
    return {};
  }
  const keys = featuresFor(audience);
  Object.keys(ent).forEach((k) => {
    if (!keys.some((f) => f.key === k)) fields.push({ path: `entitlements.${k}`, message: `Not a ${audience} feature in the catalog.` });
  });
  const out = {};
  keys.forEach((f) => {
    const v = ent[f.key] ?? null;
    if (f.locked !== undefined && v !== f.locked) {
      fields.push({ path: `entitlements.${f.key}`, message: 'Included credits must stay 0 until a lawyer confirms credits can be part of a plan.' });
    } else if (v !== null && !isInt(v, 0, MAX_LIMIT)) {
      fields.push({ path: `entitlements.${f.key}`, message: 'A whole number from 0 to 1,000,000, or unlimited.' });
    }
    out[f.key] = v;
  });
  return out;
}

/** Returns a response for the plan routes, or undefined if the path isn't one of them. */
export function handlePlans({ is, body, query, fail, invalid, log, uuid, now, plans }) {
  let m;
  const view = (p) => ({ ...p });
  const sorted = (items) =>
    [...items].sort((a, b) => AUDIENCES.indexOf(a.audience) - AUDIENCES.indexOf(b.audience) || a.sortOrder - b.sortOrder);

  if (is('GET', '/plans')) {
    let items = plans;
    if (query.audience) items = items.filter((p) => p.audience === query.audience);
    if (query.includeArchived !== 'true') items = items.filter((p) => !p.archivedAt);
    return { items: sorted(items).map(view), nextCursor: null };
  }

  if (is('POST', '/plans/reorder')) {
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    if (!ids.length) return invalid([{ path: 'ids', message: 'Send at least one plan id.' }]);
    const found = ids.map((pid) => plans.find((p) => p.id === pid && !p.archivedAt));
    if (found.some((p) => !p)) return fail(404, 'NOT_FOUND', 'A plan in the list was not found or is archived.');
    found.forEach((p, i) => Object.assign(p, { sortOrder: (i + 1) * 10, updatedAt: now() }));
    log('plan.reorder', 'plan', null, { count: ids.length });
    return { items: found.map(view), nextCursor: null };
  }

  if (is('POST', '/plans')) {
    const b = body || {};
    const fields = [];
    const name = String(b.name || '').trim();
    if (!name || name.length > 80) fields.push({ path: 'name', message: 'Give the plan a name of 1 to 80 characters.' });
    if (b.description != null && String(b.description).length > 1000) fields.push({ path: 'description', message: 'At most 1000 characters.' });
    if (!isInt(b.pricePaise, 1, MAX_PRICE_PAISE)) fields.push({ path: 'pricePaise', message: 'Enter a price from ₹0.01 to ₹10,00,000.' });
    if (!PERIODS.includes(b.billingPeriod)) fields.push({ path: 'billingPeriod', message: 'Choose how often people pay.' });
    if (!AUDIENCES.includes(b.audience)) fields.push({ path: 'audience', message: 'Choose who the plan is for.' });
    const entitlements = AUDIENCES.includes(b.audience) ? checkEntitlements(b.audience, b.entitlements, fields) : {};
    if (fields.length) return invalid(fields);
    const last = Math.max(0, ...plans.filter((p) => p.audience === b.audience).map((p) => p.sortOrder));
    const p = {
      id: uuid(), name, description: b.description ?? null, pricePaise: String(b.pricePaise), currency: 'INR', billingPeriod: b.billingPeriod,
      audience: b.audience, entitlements, isFree: false, sortOrder: b.sortOrder ?? last + 10, isActive: b.isActive ?? true,
      archivedAt: null, activeSubscribers: 0, createdAt: now(), updatedAt: now(),
    };
    plans.push(p);
    log('plan.create', 'plan', p.id);
    return view(p);
  }

  const find = (pid) => plans.find((p) => p.id === pid);
  if ((m = is('PATCH', '/plans/:id'))) {
    const p = find(m.id);
    if (!p) return fail(404, 'NOT_FOUND', 'Plan not found.');
    if (p.archivedAt) return fail(409, 'PLAN_ARCHIVED', "Archived plans can't be changed.");
    const b = body || {};
    if (!Object.keys(b).length) return invalid([{ path: 'body', message: 'Change at least one field.' }]);
    if (p.isFree && b.isActive === false) return fail(409, 'PLAN_FREE_LOCKED', 'The Free plan is always active.');
    const fields = [];
    if (b.name !== undefined && (!String(b.name).trim() || String(b.name).length > 80)) fields.push({ path: 'name', message: 'Give the plan a name of 1 to 80 characters.' });
    if (b.audience !== undefined) fields.push({ path: 'audience', message: 'The audience of a plan never changes.' });
    if (b.pricePaise !== undefined) {
      if (p.isFree && b.pricePaise !== 0) fields.push({ path: 'pricePaise', message: 'The Free plan always costs ₹0.' });
      else if (!p.isFree && !isInt(b.pricePaise, 1, MAX_PRICE_PAISE)) fields.push({ path: 'pricePaise', message: 'Enter a price from ₹0.01 to ₹10,00,000.' });
    }
    if (b.billingPeriod !== undefined && !PERIODS.includes(b.billingPeriod)) fields.push({ path: 'billingPeriod', message: 'Choose how often people pay.' });
    const entitlements = b.entitlements !== undefined ? checkEntitlements(p.audience, b.entitlements, fields) : undefined;
    if (fields.length) return invalid(fields);
    ['name', 'description', 'billingPeriod', 'isActive', 'sortOrder'].forEach((k) => {
      if (b[k] !== undefined) p[k] = k === 'name' ? String(b[k]).trim() : b[k];
    });
    if (b.pricePaise !== undefined) p.pricePaise = String(b.pricePaise);
    if (entitlements) p.entitlements = entitlements;
    p.updatedAt = now();
    log('plan.update', 'plan', p.id);
    return view(p);
  }

  if ((m = is('POST', '/plans/:id/archive'))) {
    const p = find(m.id);
    if (!p) return fail(404, 'NOT_FOUND', 'Plan not found.');
    if (p.isFree) return fail(409, 'PLAN_FREE_LOCKED', "The Free plan can't be archived.");
    if (p.archivedAt) return fail(409, 'PLAN_ARCHIVED', 'This plan is already archived.');
    Object.assign(p, { isActive: false, archivedAt: now(), updatedAt: now() });
    log('plan.archive', 'plan', p.id);
    return view(p);
  }

  return undefined;
}

/* ------------------------------ Coupons ------------------------------ */

const maskPhone = (p) => (p ? `******${p.replace(/\D/g, '').slice(-4)}` : null);
const maskEmail = (e) => (e ? `${e[0]}***@${e.split('@')[1]}` : null);

/**
 * Coupons plus their uses (redemptions). usedCount, remainingUses, totalDiscountGivenPaise and
 * lastUsedAt are worked out from the uses, like the real API.
 */
export function createCouponsDb({ uuid, plans, users }) {
  const DAY = 864e5;
  const iso = (ms) => new Date(Date.now() + ms).toISOString();
  const basic = plans.find((p) => p.name === 'Basic');
  const advocates = users.filter((u) => u.role === 'advocate' && u.status === 'active');
  const buyers = users.filter((u) => u.status === 'active');
  const coupon = (code, kind, value, extra, daysAgo) => ({
    id: uuid(), code, kind, value, maxDiscountPaise: null, validFrom: null, validTo: null, totalLimit: null, perUserLimit: null,
    planIds: null, isActive: true, assignedToUserId: null, createdAt: iso(-daysAgo * DAY), updatedAt: iso(-daysAgo * DAY), ...extra,
  });
  const coupons = [
    coupon('NEWYEAR', 'percent', 25, { maxDiscountPaise: 15000, validFrom: iso(6 * DAY), validTo: iso(20 * DAY), totalLimit: 1000, perUserLimit: 1 }, 1),
    coupon('ASHA10', 'percent', 10, { perUserLimit: 1, assignedToUserId: advocates[0]?.id ?? null }, 8),
    coupon('LAUNCH20', 'percent', 20, { maxDiscountPaise: 10000, validFrom: iso(-10 * DAY), validTo: iso(20 * DAY), totalLimit: 500, perUserLimit: 1, planIds: [basic.id] }, 12),
    coupon('FLAT50', 'fixed', 5000, { assignedToUserId: advocates[0]?.id ?? null }, 30),
    coupon('PARTNER100', 'percent', 100, { totalLimit: 20, perUserLimit: 1, assignedToUserId: advocates[1]?.id ?? null }, 40),
    coupon('TESTCODE', 'fixed', 100, { isActive: false }, 50),
    coupon('DIWALI', 'percent', 30, { validFrom: iso(-70 * DAY), validTo: iso(-55 * DAY), totalLimit: 300 }, 75),
  ];

  // Sample uses: [code, how many, paid plan to use]
  const paid = plans.filter((p) => !p.isFree);
  const redemptions = [];
  [['ASHA10', 6], ['LAUNCH20', 37], ['FLAT50', 14], ['PARTNER100', 20], ['TESTCODE', 2], ['DIWALI', 41]].forEach(([code, count], ci) => {
    const c = coupons.find((x) => x.code === code);
    for (let i = 0; i < count; i += 1) {
      const user = buyers[(i * 7 + ci * 3) % buyers.length];
      const plan = c.planIds ? plans.find((p) => p.id === c.planIds[0]) : paid[(i + ci) % paid.length];
      const original = Number(plan.pricePaise);
      let off = c.kind === 'percent' ? Math.floor((original * c.value) / 100) : c.value;
      if (c.maxDiscountPaise) off = Math.min(off, c.maxDiscountPaise);
      off = Math.min(off, original);
      redemptions.push({
        id: uuid(), couponId: c.id, userId: user.id, planId: plan.id, orderId: uuid(),
        originalPaise: original, discountPaise: off, finalPaise: original - off,
        paymentStatus: i % 11 === 5 ? 'refunded' : 'granted',
        usedAt: iso(-((i * 13 + ci * 5) % 50) * DAY - i * 3.6e6),
      });
    }
  });
  return { coupons, redemptions };
}

/** Returns a response for the coupon routes, or undefined if the path isn't one of them. */
export function handleCoupons({ is, body, query, fail, invalid, log, uuid, now, page, plans, users, couponDb }) {
  const { coupons, redemptions } = couponDb;
  let m;
  const userById = (uid) => users.find((u) => u.id === uid);
  const usesOf = (cid) => redemptions.filter((r) => r.couponId === cid);

  const view = (c) => {
    const uses = usesOf(c.id);
    const adv = c.assignedToUserId ? userById(c.assignedToUserId) : null;
    const { assignedToUserId, ...rest } = c;
    return {
      ...rest,
      maxDiscountPaise: c.maxDiscountPaise == null ? null : String(c.maxDiscountPaise),
      usedCount: uses.length,
      remainingUses: c.totalLimit == null ? null : Math.max(0, c.totalLimit - uses.length),
      totalDiscountGivenPaise: String(uses.reduce((s, r) => s + r.discountPaise, 0)),
      lastUsedAt: uses.reduce((t, r) => (!t || r.usedAt > t ? r.usedAt : t), null),
      assignedTo: adv ? { id: adv.id, name: adv.fullName, enrolmentNo: adv.advocate?.enrolmentNo ?? null } : null,
    };
  };

  const useView = (r) => {
    const u = userById(r.userId);
    const p = plans.find((x) => x.id === r.planId);
    return {
      id: r.id, couponId: r.couponId, couponCode: coupons.find((c) => c.id === r.couponId)?.code,
      user: { id: u.id, name: u.fullName, role: u.role, phone: maskPhone(u.phone), email: maskEmail(u.email) },
      plan: { id: p.id, name: p.name }, orderId: r.orderId,
      originalPaise: String(r.originalPaise), discountPaise: String(r.discountPaise), finalPaise: String(r.finalPaise),
      paymentStatus: r.paymentStatus, usedAt: r.usedAt,
    };
  };

  /** from (included) / to (not included) on the time of use, newest first. */
  const inRange = (list) => {
    let out = list;
    if (query.from) out = out.filter((r) => r.usedAt >= new Date(query.from).toISOString());
    if (query.to) out = out.filter((r) => r.usedAt < new Date(query.to).toISOString());
    return [...out].sort((a, b) => b.usedAt.localeCompare(a.usedAt));
  };
  const badLimit = () => query.limit !== undefined && !isInt(Number(query.limit), 1, 100);

  if (is('GET', '/coupons')) {
    if (badLimit()) return invalid([{ path: 'limit', message: 'From 1 to 100.' }]);
    let items = coupons.map(view);
    if (query.assignedTo) items = items.filter((c) => c.assignedTo?.id === query.assignedTo);
    if (query.assigned === 'true') items = items.filter((c) => c.assignedTo);
    if (query.assigned === 'false') items = items.filter((c) => !c.assignedTo);
    if (query.active === 'true') items = items.filter((c) => c.isActive);
    if (query.active === 'false') items = items.filter((c) => !c.isActive);
    if (query.q) items = items.filter((c) => c.code.toLowerCase().includes(String(query.q).toLowerCase()));
    items.sort(query.sort === 'most_used' ? (a, b) => b.usedCount - a.usedCount : (a, b) => b.createdAt.localeCompare(a.createdAt));
    log('coupon.list', 'coupon', null);
    return page(items, { ...query, limit: query.limit || 50 });
  }

  if ((m = is('GET', '/coupons/:id/redemptions'))) {
    if (!coupons.some((c) => c.id === m.id)) return fail(404, 'NOT_FOUND', 'Coupon not found.');
    if (badLimit()) return invalid([{ path: 'limit', message: 'From 1 to 100.' }]);
    log('coupon.redemptions_view', 'coupon', m.id);
    return page(inRange(usesOf(m.id)).map(useView), { ...query, limit: query.limit || 50 });
  }

  if (is('GET', '/coupon-redemptions')) {
    if (badLimit()) return invalid([{ path: 'limit', message: 'From 1 to 100.' }]);
    let list = redemptions;
    const mine = query.assignedTo ? coupons.filter((c) => c.assignedToUserId === query.assignedTo).map((c) => c.id) : null;
    if (mine) list = list.filter((r) => mine.includes(r.couponId));
    if (query.couponId) list = list.filter((r) => r.couponId === query.couponId);
    list = inRange(list);
    const res = page(list.map(useView), { ...query, limit: query.limit || 50 });
    log('coupon.redemptions_view', 'coupon', query.couponId ?? null);
    if (!mine) return res;
    return {
      summary: {
        couponsGiven: mine.length,
        totalRedemptions: list.length,
        uniqueUsers: new Set(list.map((r) => r.userId)).size,
        totalDiscountGivenPaise: String(list.reduce((s, r) => s + r.discountPaise, 0)),
      },
      ...res,
    };
  }

  /** Field rules shared by create and edit; `c` is the merged result. */
  const check = (c, b, fields) => {
    if (b.value !== undefined || b.kind !== undefined) {
      if (c.kind === 'percent' && !isInt(c.value, 1, 100)) fields.push({ path: 'value', message: 'A percentage from 1 to 100.' });
      if (c.kind === 'fixed' && !isInt(c.value, 1, MAX_PRICE_PAISE)) fields.push({ path: 'value', message: 'An amount of at least ₹0.01.' });
    }
    if (b.maxDiscountPaise != null && !isInt(b.maxDiscountPaise, 1, MAX_PRICE_PAISE)) fields.push({ path: 'maxDiscountPaise', message: 'At least ₹0.01, or no cap.' });
    ['validFrom', 'validTo'].forEach((k) => {
      if (b[k] != null && Number.isNaN(Date.parse(b[k]))) fields.push({ path: k, message: 'Not a valid date.' });
    });
    if (c.validFrom && c.validTo && Date.parse(c.validTo) <= Date.parse(c.validFrom)) fields.push({ path: 'validTo', message: 'The end must be after the start.' });
    if (b.totalLimit != null && !isInt(b.totalLimit, 1, 1_000_000)) fields.push({ path: 'totalLimit', message: 'From 1 to 1,000,000, or no limit.' });
    if (b.perUserLimit != null && !isInt(b.perUserLimit, 1, 1000)) fields.push({ path: 'perUserLimit', message: 'From 1 to 1000, or no limit.' });
    if (b.planIds != null) {
      if (!Array.isArray(b.planIds) || !b.planIds.length) fields.push({ path: 'planIds', message: 'Pick at least one plan, or allow all plans.' });
      else if (b.planIds.some((pid) => !plans.some((p) => p.id === pid))) fields.push({ path: 'planIds', message: 'One of the plans does not exist.' });
    }
  };
  const notAdvocate = (uid) => uid != null && userById(uid)?.role !== 'advocate';
  const assigneeError = () => fail(422, 'COUPON_ASSIGNEE_NOT_ADVOCATE', 'A coupon can only be given to an advocate account.');

  if (is('POST', '/coupons')) {
    const b = body || {};
    const fields = [];
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(String(b.code || ''))) fields.push({ path: 'code', message: '3 to 32 letters, numbers, - or _.' });
    if (!['percent', 'fixed'].includes(b.kind)) fields.push({ path: 'kind', message: 'Choose percent or fixed.' });
    const c = {
      id: uuid(), code: String(b.code || ''), kind: b.kind, value: b.value, maxDiscountPaise: b.maxDiscountPaise ?? null,
      validFrom: b.validFrom ?? null, validTo: b.validTo ?? null, totalLimit: b.totalLimit ?? null, perUserLimit: b.perUserLimit ?? null,
      planIds: b.planIds ?? null, isActive: b.isActive ?? true, assignedToUserId: b.assignedToUserId ?? null, createdAt: now(), updatedAt: now(),
    };
    check(c, { ...b, value: b.value ?? null }, fields);
    if (fields.length) return invalid(fields);
    if (coupons.some((y) => y.code.toLowerCase() === c.code.toLowerCase())) return fail(409, 'COUPON_CODE_TAKEN', 'This code is already used by another coupon.');
    if (notAdvocate(c.assignedToUserId)) return assigneeError();
    coupons.push(c);
    log('coupon.create', 'coupon', c.id);
    return view(c);
  }

  if ((m = is('PATCH', '/coupons/:id'))) {
    const c = coupons.find((y) => y.id === m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Coupon not found.');
    const b = body || {};
    if (!Object.keys(b).length) return invalid([{ path: 'body', message: 'Change at least one field.' }]);
    const fields = [];
    if (b.code !== undefined) fields.push({ path: 'code', message: "The code can't change." });
    if (b.kind !== undefined) fields.push({ path: 'kind', message: "The type can't change." });
    const editable = ['value', 'maxDiscountPaise', 'validFrom', 'validTo', 'totalLimit', 'perUserLimit', 'planIds', 'isActive', 'assignedToUserId'];
    const merged = { ...c, ...Object.fromEntries(editable.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])) };
    check(merged, b, fields);
    if (fields.length) return invalid(fields);
    if (b.assignedToUserId !== undefined && notAdvocate(b.assignedToUserId)) return assigneeError();
    Object.assign(c, merged, { updatedAt: now() });
    log('coupon.update', 'coupon', c.id);
    return view(c);
  }

  return undefined;
}
