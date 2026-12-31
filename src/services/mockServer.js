// In-memory stand-in for the admin API, used only when VITE_API_URL is not set.
// Response shapes follow https://api.advsos360.com/docs/openapi.json so the demo behaves like production.
import * as seed from '../data/mockData';
import { createExtraDb, handleExtra } from './mockExtra';
import { createCouponsDb, createPlansDb, handleCoupons, handlePlans } from './mockPlans';
import { createPaymentsDb, handlePayments } from './mockPayments';
import { createCourtDataDb, handleCourtData } from './mockCourtData';
import { createWebsiteDb, handleWebsite } from './mockWebsite';
import { createLegalNewsDb, handleLegalNews } from './mockLegalNews';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
let counter = 0x1000;
const uuid = () => {
  counter += 1;
  const h = counter.toString(16).padStart(12, '0');
  return `0000${h.slice(0, 4)}-0000-4000-8000-${h}`;
};

const ME = { id: uuid(), email: 'admin@advo360.in', name: 'Demo Admin', roles: ['super'], status: 'active', mfaEnabled: false };

const RULES = ['all_working', 'all_closed', 'second_fourth_closed', 'first_third_closed', 'unknown'];
const KIND = {
  'High Court': 'high_court', 'District Court': 'district_court', 'Sessions Court': 'sessions_court',
  'Civil Court (Sr. Div.)': 'district_court', 'Civil Court (Jr. Div.)': 'district_court',
  'Family Court': 'family_court', 'JMFC Court': 'magistrate_court', 'Consumer Commission': 'consumer_commission',
};
const COUNCIL = { 'Maharashtra & Goa': 'MAH', Delhi: 'DEL', Karnataka: 'KAR', Gujarat: 'GUJ' };

/* ------------------------------ Seed data ------------------------------ */

const courts = seed.courts.map((c) => ({
  id: uuid(), name: c.name, kind: KIND[c.type], state: c.state, district: c.district, city: c.district,
  address: c.address, pincode: null, phone: null, ecourtsCode: c.ecourtsCode || null, parentCourtId: null, location: null,
  websiteUrl: null, ecourtsUrl: null, causeListUrl: null, displayBoardUrl: null, sourceUrl: null,
  saturdayRule: 'unknown', subordinateSaturdayRule: 'unknown', linksVerifiedAt: null,
  isActive: c.status === 'Active', createdAt: '2026-10-01T09:00:00Z', updatedAt: '2026-10-01T09:00:00Z',
}));
const HC = courts[0];
Object.assign(HC, { websiteUrl: 'https://bombayhighcourt.nic.in/', saturdayRule: 'second_fourth_closed', subordinateSaturdayRule: 'second_fourth_closed' });
courts.slice(1).forEach((c) => {
  c.parentCourtId = HC.id;
});

const admins = [
  { ...ME, createdAt: '2026-10-01T09:00:00Z', lastLoginAt: now() },
  ...seed.adminUsers.slice(1).map((u, i) => ({
    id: uuid(), email: u.email, name: u.name,
    roles: [{ 'Super Admin': 'super', Verifier: 'verifier', Moderator: 'moderator' }[u.role]],
    status: 'active', mfaEnabled: false,
    createdAt: `2026-1${i % 2}-0${(i % 8) + 1}T09:00:00Z`, lastLoginAt: `${u.lastActive}T10:00:00Z`,
  })),
];

const docSvg = (label) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><rect width="100%" height="100%" fill="#F4F3F0"/><rect x="40" y="40" width="720" height="480" fill="none" stroke="#DCD9D4" stroke-width="2" stroke-dasharray="8 6"/><text x="400" y="270" font-family="sans-serif" font-size="28" fill="#474C58" text-anchor="middle">${label}</text><text x="400" y="310" font-family="sans-serif" font-size="16" fill="#878B95" text-anchor="middle">Demo document · link valid for 5 minutes</text></svg>`,
  )}`;
const DOCS = { photo: 'Profile photo', certificate: 'Enrolment certificate', idFront: 'Bar Council ID (front)', idBack: 'Bar Council ID (back)' };
const link = (fileId, kind) => ({
  fileId, mime: 'image/svg+xml', sizeBytes: 180000 + (fileId.charCodeAt(fileId.length - 1) * 997) % 600000, sha256: null,
  url: docSvg(DOCS[kind]), expiresAt: new Date(Date.now() + 300000).toISOString(),
});

const advocates = {};
const verifications = [];
seed.advocates.forEach((a) => {
  const id = uuid();
  const council = COUNCIL[a.barCouncil] || 'MAH';
  const status = { Pending: 'pending', 'On hold': 'pending', Verified: 'verified', Rejected: 'rejected' }[a.status];
  const createdAt = `${a.submittedOn}T09:30:00Z`;
  advocates[id] = {
    id, fullName: a.name, email: a.email, phone: a.phone, accountStatus: 'active', advocateStatus: status,
    rollName: a.name.toUpperCase(), enrolmentNo: a.enrolmentNo, stateBarCouncil: council,
    verifiedAt: status === 'verified' ? createdAt : null, suspendedAt: null, createdAt,
    digitalId: status === 'verified'
      ? { id: uuid(), idNumber: `ADV-${council}-${a.id.slice(4)}`, status: 'active', issuedAt: createdAt, revokedAt: null, qrUrl: 'https://advsos360.com/verify/demo', hasPublicPhoto: true }
      : null,
    submissions: [],
  };
  if (a.status !== 'Pending' && a.status !== 'On hold') return;
  const court = courts.find((c) => c.district === a.city) || courts[1];
  const claimed = a.status === 'On hold';
  const v = {
    id: uuid(), advocateId: id, status: claimed ? 'in_review' : 'submitted', submittedAt: createdAt,
    reviewer: claimed ? { id: admins[1].id, name: admins[1].name } : null, claimedAt: claimed ? now() : null, reviewedAt: null,
    details: {
      rollName: a.name.toUpperCase(), stateBarCouncil: council, enrolmentNo: a.enrolmentNo,
      enrolmentYear: Number(a.enrolmentNo.split('/').pop()), primaryCourtId: court.id,
      barAssociation: `${court.district} Bar Association`, practiceAreas: [a.practiceArea.toLowerCase()],
    },
    court: { id: court.id, name: court.name, kind: court.kind, district: court.district, state: court.state, city: court.city, highCourt: { id: HC.id, name: HC.name } },
    rollCheck: null, rejectReason: null, fieldsToFix: [],
    fileIds: { photo: uuid(), certificate: uuid(), idFront: uuid(), idBack: uuid() },
    documentsPurgedAt: null, history: [], digitalId: null,
  };
  verifications.push(v);
  advocates[id].submissions.push({ id: v.id, status: v.status, submittedAt: v.submittedAt, reviewedAt: null });
});
verifications.sort((x, y) => x.submittedAt.localeCompare(y.submittedAt));

const holidays = seed.holidays.map((h) => ({
  id: uuid(), date: h.date, endDate: null, name: h.name, kind: h.type === 'Vacation' ? 'vacation' : 'holiday',
  scope: h.appliesTo === 'All courts' ? 'national' : 'state', state: h.appliesTo === 'All courts' ? null : h.appliesTo === 'Goa' ? 'Goa' : 'Maharashtra',
  courtId: null, appliesTo: h.appliesTo === 'Bombay High Court' ? 'high_court' : 'all', filingOpen: h.type === 'Vacation' ? true : null, sourceUrl: null,
}));

const audit = [];
function log(action, targetType, targetId, meta = {}) {
  audit.unshift({ id: uuid(), actorType: 'admin', actorId: ME.id, action, targetType, targetId, ip: '203.0.113.10', meta, createdAt: now() });
}
['verification.approve', 'court.update', 'admin.create', 'verification.reject', 'court_holiday.create'].forEach((action, i) =>
  audit.push({
    id: uuid(), actorType: 'admin', actorId: admins[(i % 4) + 1].id, action, targetType: action.split('.')[0], targetId: uuid(),
    ip: '203.0.113.11', meta: {}, createdAt: new Date(Date.now() - (i + 1) * 3.6e6 * 5).toISOString(),
  }),
);
audit.push({ id: uuid(), actorType: 'system', actorId: null, action: 'verification.documents_purged', targetType: 'verification', targetId: uuid(), ip: null, meta: { reason: 'retention' }, createdAt: new Date(Date.now() - 864e5 * 2).toISOString() });

/* ------------------------------ Projections ------------------------------ */

const waiting = (v) => Math.max(0, Math.round((Date.now() - new Date(v.submittedAt).getTime()) / 1000));

/** VerificationQueueItem */
const queueItem = (v) => ({
  id: v.id, advocateId: v.advocateId, status: v.status, name: advocates[v.advocateId].fullName, rollName: v.details.rollName,
  stateBarCouncil: v.details.stateBarCouncil, enrolmentNo: v.details.enrolmentNo,
  court: { name: v.court.name, district: v.court.district, state: v.court.state },
  submittedAt: v.submittedAt, waitingSec: waiting(v),
  overdue: ['submitted', 'in_review'].includes(v.status) && waiting(v) > 86400,
  reviewer: v.reviewer, claimedAt: v.claimedAt, reviewedAt: v.reviewedAt, rejectReason: v.rejectReason,
});

/** AdminVerification */
const fullVerification = (v) => {
  const a = advocates[v.advocateId];
  const { fileIds, ...rest } = v;
  return {
    ...rest,
    waitingSec: waiting(v),
    overdue: ['submitted', 'in_review'].includes(v.status) && waiting(v) > 86400,
    documents: v.documentsPurgedAt ? null : Object.fromEntries(Object.entries(fileIds).map(([k, id]) => [k, link(id, k)])),
    account: { id: a.id, fullName: a.fullName, email: a.email, phone: a.phone, accountStatus: a.accountStatus, advocateStatus: a.advocateStatus, createdAt: a.createdAt },
  };
};

/** AdminDecisionResult */
const decision = (v) => ({
  id: v.id, advocateId: v.advocateId, status: v.status, advocateStatus: advocates[v.advocateId].advocateStatus,
  reviewerId: v.reviewer?.id ?? null, reviewedAt: v.reviewedAt, rejectReason: v.rejectReason, fieldsToFix: v.fieldsToFix, digitalId: v.digitalId,
});

const courtSummary = (c) => ({
  id: c.id, name: c.name, kind: c.kind, district: c.district, state: c.state, city: c.city,
  highCourt: c.parentCourtId ? { id: HC.id, name: HC.name } : null, isActive: c.isActive,
});

const resetTokens = new Map(); // adminId → { token, expiresAt, used }
let resetAttempts = [];

/** True if `a` is the only active super admin (disabled admins don't count). */
const lastSuper = (a) =>
  a.status === 'active' && a.roles.includes('super') && !admins.some((x) => x !== a && x.status === 'active' && x.roles.includes('super'));

/* AdminUserItem: app users (clients + advocates), newest first */
const CLIENT_LAST = ['Sharma', 'Patil', 'Kulkarni', 'Rao', 'Nair', 'Shaikh', 'Fernandes', 'Joshi'];
const users = [
  ...Object.values(advocates).map((a, i) => ({
    id: a.id, role: 'advocate', fullName: a.fullName, email: a.email, phone: a.phone, city: seed.advocates[i]?.city ?? null,
    status: i % 23 === 7 ? 'suspended' : 'active', deletionRequestedAt: i % 19 === 4 ? new Date(Date.now() - 864e5 * 3).toISOString() : null,
    advocate: {
      status: a.advocateStatus, enrolmentNo: a.enrolmentNo, stateBarCouncil: a.stateBarCouncil, verifiedAt: a.verifiedAt,
      primaryCourt: { id: courts[(i % (courts.length - 1)) + 1].id, name: courts[(i % (courts.length - 1)) + 1].name },
    },
    lastSeenAt: i % 6 === 5 ? null : new Date(Date.now() - (i * 37 + 3) * 3.6e5).toISOString(), createdAt: a.createdAt,
  })),
  ...Array.from({ length: 40 }, (_, i) => {
    const name = `${seed.advocates[(i * 7) % seed.advocates.length].name.split(' ')[0]} ${CLIENT_LAST[i % CLIENT_LAST.length]}`;
    return {
      id: uuid(), role: 'client', fullName: i === 13 ? null : name, email: i % 5 === 2 ? null : `${name.toLowerCase().replace(' ', '.')}${i}@gmail.com`,
      phone: `+91 9${String(800000000 + i * 1234567).slice(0, 9)}`, city: ['Mumbai', 'Pune', 'Nagpur', 'Panaji'][i % 4],
      status: i === 9 ? 'deleted' : i % 17 === 3 ? 'suspended' : 'active', deletionRequestedAt: i === 9 || i === 21 ? new Date(Date.now() - 864e5 * (i % 6)).toISOString() : null,
      advocate: null, lastSeenAt: new Date(Date.now() - (i * 53 + 1) * 6e4 * 30).toISOString(),
      createdAt: new Date(Date.now() - (i * 2 + 1) * 864e5).toISOString(),
    };
  }),
].sort((x, y) => y.createdAt.localeCompare(x.createdAt));

const RESTORE_DAYS = 30;
const deletedInfo = (daysAgo) => {
  const at = new Date(Date.now() - daysAgo * 864e5);
  return { deletedAt: at.toISOString(), restorableUntil: new Date(at.getTime() + RESTORE_DAYS * 864e5).toISOString() };
};
users.forEach((u) => Object.assign(u, u.status === 'deleted' ? deletedInfo(12) : { deletedAt: null, restorableUntil: null }));
// One recently deleted (restorable) and one past the 30-day window.
const clients = users.filter((u) => u.role === 'client');
Object.assign(clients[3], { status: 'deleted' }, deletedInfo(5));
Object.assign(clients[8], { status: 'deleted' }, deletedInfo(40));

// Data for the later admin modules (see mockExtra.js).
const x = createExtraDb({ uuid, ME, users, advocates, courts });
const plans = createPlansDb({ uuid });
const couponDb = createCouponsDb({ uuid, plans, users });
const payDb = createPaymentsDb({ uuid, plans, users, couponDb });
const cdb = createCourtDataDb({ uuid, courts, users });
const wdb = createWebsiteDb({ uuid });
const ndb = createLegalNewsDb();

/* ------------------------------ Helpers ------------------------------ */

function page(items, query) {
  const limit = Math.min(Number(query.limit) || 25, 100);
  const start = Number(query.cursor) || 0;
  return { items: items.slice(start, start + limit), nextCursor: start + limit < items.length ? String(start + limit) : null };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  const [header = [], ...body] = rows;
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/* ------------------------------ Router ------------------------------ */

/**
 * Entry point. Responses are deep-copied like JSON over the network, so Redux (which freezes state)
 * never holds references to the demo database's own objects.
 */
export async function mockRequest(method, path, opts) {
  const res = await route(method, path, opts);
  return res == null ? res : JSON.parse(JSON.stringify(res));
}

async function route(method, path, { body, query = {}, headers, ApiError }) {
  await wait(250 + Math.random() * 250);
  const fail = (status, code, message, fields) =>
    Promise.reject(new ApiError(status, { error: { code, message, details: fields ? { fields } : undefined } }));
  const invalid = (fields) => fail(400, 'VALIDATION_FAILED', 'Check the highlighted fields.', fields);
  const seg = path.split('/').filter(Boolean);
  const is = (m, pattern) => {
    if (m !== method) return null;
    const p = pattern.split('/').filter(Boolean);
    if (p.length !== seg.length) return null;
    const params = {};
    for (let i = 0; i < p.length; i += 1) {
      if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(seg[i]);
      else if (p[i] !== seg[i]) return null;
    }
    return params;
  };
  let m;

  /* Sign-in */
  if (is('POST', '/auth/login')) {
    if (!body?.email || !body?.password || body.password.length < 6) return fail(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    ME.email = body.email;
    ME.name = body.email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Demo Admin';
    Object.assign(admins[0], { email: ME.email, name: ME.name, lastLoginAt: now() });
    return { accessToken: `demo_at_${uuid()}`, refreshToken: `demo_rt_${uuid()}`, expiresIn: 900, admin: { ...admins[0] } };
  }
  if (is('POST', '/auth/refresh')) {
    if (!body?.refreshToken) return fail(401, 'INVALID_REFRESH', 'Session expired.');
    return { accessToken: `demo_at_${uuid()}`, refreshToken: `demo_rt_${uuid()}` };
  }
  if (is('POST', '/auth/logout')) return null;

  // Forgot password (TEMPORARY in the real API too: the token comes back in the response, no email yet).
  if (is('POST', '/auth/password/forgot')) {
    const idf = String(body?.identifier || '').trim().toLowerCase();
    if (!idf) return invalid([{ path: 'identifier', message: 'Required.' }]);
    resetAttempts = resetAttempts.filter((t) => Date.now() - t < 3.6e6);
    if (resetAttempts.length >= 10) return fail(429, 'RATE_LIMITED', 'Too many requests.');
    resetAttempts.push(Date.now());
    const a = admins.find((x) => x.email.toLowerCase() === idf && x.status === 'active');
    if (!a) return fail(404, 'ACCOUNT_NOT_FOUND', 'No account found.');
    const t = { token: `rst_${uuid()}_${Math.random().toString(36).slice(2, 12)}`, adminId: a.id, expiresAt: Date.now() + 600000, used: false };
    resetTokens.set(a.id, t); // only the newest token per admin works
    log('admin.password_reset_requested', 'admin', a.id);
    return { accountFound: true, resetToken: t.token, expiresAt: new Date(t.expiresAt).toISOString() };
  }
  if (is('POST', '/auth/password/reset')) {
    const pw = String(body?.newPassword || '');
    if (pw.length < 8 || pw.length > 128) return invalid([{ path: 'newPassword', message: 'Use 8 to 128 characters.' }]);
    const t = [...resetTokens.values()].find((x) => x.token === body?.resetToken);
    if (!t || t.used || t.expiresAt <= Date.now()) return fail(422, 'TOKEN_INVALID', 'The reset token is wrong, used or expired.');
    t.used = true;
    log('admin.password_reset', 'admin', t.adminId);
    return null;
  }
  if (!headers.Authorization) return fail(401, 'UNAUTHENTICATED', 'Sign in to continue.');

  if (is('POST', '/auth/password')) {
    if ((body?.newPassword || '').length < 12) return invalid([{ path: 'newPassword', message: 'Use at least 12 characters.' }]);
    log('admin.password_change', 'admin', ME.id);
    return null;
  }
  if (is('GET', '/me')) return { ...admins[0] };

  /* Enrolment review */
  const findVer = (id) => verifications.find((v) => v.id === id);
  if (is('GET', '/verifications')) {
    // status: open (default) | submitted | in_review | approved | rejected | done | all
    const st = query.status || 'open';
    const GROUPS = { open: ['submitted', 'in_review'], done: ['approved', 'rejected'], all: null }; // null = no filter
    const want = st in GROUPS ? GROUPS[st] : [st];
    let items = want ? verifications.filter((v) => want.includes(v.status)) : [...verifications];
    if (['approved', 'rejected', 'done'].includes(st)) items.sort((x, y) => String(y.reviewedAt).localeCompare(String(x.reviewedAt)));
    else if (st === 'all') items.sort((x, y) => y.submittedAt.localeCompare(x.submittedAt));
    if (query.council) items = items.filter((v) => v.details.stateBarCouncil === query.council);
    if (query.state) items = items.filter((v) => v.court.state.toLowerCase() === String(query.state).toLowerCase());
    if (query.district) items = items.filter((v) => (v.court.district || '').toLowerCase() === String(query.district).toLowerCase());
    return page(items.map(queueItem), query);
  }
  if ((m = is('GET', '/verifications/:id/files/:fileId/url'))) {
    const v = findVer(m.id);
    const kind = v && Object.entries(v.fileIds).find(([, id]) => id === m.fileId)?.[0];
    if (!kind) return fail(404, 'NOT_FOUND', 'File not found.');
    log('verification.file_link', 'verification', v.id, { kind });
    return link(m.fileId, kind);
  }
  if ((m = is('GET', '/verifications/:id'))) {
    const v = findVer(m.id);
    if (!v) return fail(404, 'NOT_FOUND', 'Submission not found.');
    log('verification.view', 'verification', v.id);
    return fullVerification(v);
  }
  if ((m = is('POST', '/verifications/:id/start-review'))) {
    const v = findVer(m.id);
    if (!v) return fail(404, 'NOT_FOUND', 'Submission not found.');
    if (!['submitted', 'in_review'].includes(v.status)) return fail(409, 'WRONG_STATUS', 'This submission has already been decided.');
    if (v.reviewer && v.reviewer.id !== ME.id && !body?.takeover)
      return fail(409, 'ALREADY_CLAIMED', `${v.reviewer.name} is already reviewing this submission.`);
    Object.assign(v, { status: 'in_review', reviewer: { id: ME.id, name: ME.name }, claimedAt: now() });
    log('verification.start_review', 'verification', v.id, { takeover: Boolean(body?.takeover) });
    return decision(v);
  }
  const decide = (v) => {
    if (!v) return fail(404, 'NOT_FOUND', 'Submission not found.');
    if (v.status !== 'in_review' || v.reviewer?.id !== ME.id) return fail(409, 'WRONG_STATUS', 'Start the review before deciding.');
    return null;
  };
  if ((m = is('POST', '/verifications/:id/approve'))) {
    const v = findVer(m.id);
    const blocked = decide(v);
    if (blocked) return blocked;
    const rc = body?.rollCheck ?? {};
    const fields = ['source', 'matchedName', 'checkedAt'].filter((k) => !rc[k]).map((k) => ({ path: `rollCheck.${k}`, message: 'Required.' }));
    if (fields.length) return invalid(fields);
    const a = advocates[v.advocateId];
    const digitalId = { id: uuid(), idNumber: `ADV-${v.details.stateBarCouncil}-${String(counter).slice(-5)}`, status: 'active', issuedAt: now(), revokedAt: null, qrUrl: 'https://advsos360.com/verify/demo', hasPublicPhoto: true };
    Object.assign(v, { status: 'approved', reviewedAt: now(), rollCheck: rc, digitalId });
    Object.assign(a, { advocateStatus: 'verified', verifiedAt: now(), digitalId });
    a.submissions.find((s) => s.id === v.id).status = 'approved';
    log('verification.approve', 'verification', v.id);
    return decision(v);
  }
  if ((m = is('POST', '/verifications/:id/reject'))) {
    const v = findVer(m.id);
    const blocked = decide(v);
    if (blocked) return blocked;
    const len = (body?.reason || '').trim().length;
    if (len < 10 || len > 500) return invalid([{ path: 'reason', message: 'Write 10 to 500 characters.' }]);
    Object.assign(v, { status: 'rejected', reviewedAt: now(), rejectReason: body.reason, fieldsToFix: body.fieldsToFix || [] });
    advocates[v.advocateId].advocateStatus = 'rejected';
    advocates[v.advocateId].submissions.find((s) => s.id === v.id).status = 'rejected';
    log('verification.reject', 'verification', v.id);
    return decision(v);
  }

  /* Advocates (AdminAdvocate) */
  if ((m = is('GET', '/advocates/:id'))) return advocates[m.id] ?? fail(404, 'NOT_FOUND', 'Advocate not found.');
  if ((m = is('POST', '/advocates/:id/suspend'))) {
    const a = advocates[m.id];
    if (!a) return fail(404, 'NOT_FOUND', 'Advocate not found.');
    if (a.advocateStatus !== 'verified') return fail(409, 'WRONG_STATUS', 'Only verified advocates can be suspended.');
    if ((body?.reason || '').trim().length < 10) return invalid([{ path: 'reason', message: 'Write at least 10 characters.' }]);
    Object.assign(a, { advocateStatus: 'suspended', suspendedAt: now() });
    log('advocate.suspend', 'advocate', a.id, { reason: body.reason });
    return a;
  }
  if ((m = is('POST', '/advocates/:id/reinstate'))) {
    const a = advocates[m.id];
    if (!a) return fail(404, 'NOT_FOUND', 'Advocate not found.');
    if (a.advocateStatus !== 'suspended') return fail(409, 'WRONG_STATUS', 'This advocate is not suspended.');
    Object.assign(a, { advocateStatus: 'verified', suspendedAt: null });
    log('advocate.reinstate', 'advocate', a.id);
    return a;
  }

  /* Audit */
  if (is('GET', '/audit-logs')) {
    let items = audit;
    ['actorType', 'actorId', 'action', 'targetType', 'targetId'].forEach((k) => {
      if (query[k]) items = items.filter((e) => String(e[k]) === String(query[k]));
    });
    return page(items, query);
  }

  /* App users (read-only, audited) */
  if (is('GET', '/users')) {
    const fields = [];
    if (query.role && !['client', 'advocate'].includes(query.role)) fields.push({ path: 'role', message: 'Invalid role.' });
    if (query.q !== undefined && (String(query.q).length < 1 || String(query.q).length > 100)) fields.push({ path: 'q', message: '1 to 100 characters.' });
    if (fields.length) return invalid(fields);
    // Advocate status changes with approvals/suspensions, so read it live.
    let items = users.map((u) =>
      u.advocate ? { ...u, advocate: { ...u.advocate, status: advocates[u.id].advocateStatus, verifiedAt: advocates[u.id].verifiedAt } } : u,
    );
    if (query.role) items = items.filter((u) => u.role === query.role);
    if (query.status) items = items.filter((u) => u.status === query.status);
    if (query.advocateStatus) items = items.filter((u) => u.advocate?.status === query.advocateStatus);
    if (query.deletionRequested === 'true') items = items.filter((u) => u.deletionRequestedAt);
    if (query.deletionRequested === 'false') items = items.filter((u) => !u.deletionRequestedAt);
    if (query.q) {
      const t = String(query.q).toLowerCase();
      const digits = t.replace(/\D/g, '');
      items = items.filter(
        (u) =>
          (u.fullName || '').toLowerCase().includes(t) || (u.email || '').toLowerCase().includes(t) ||
          (digits.length >= 3 && (u.phone || '').replace(/\D/g, '').includes(digits)) ||
          (u.advocate?.enrolmentNo || '').toLowerCase().includes(t),
      );
    }
    log('user.list', 'user', null, { filters: Object.keys(query).filter((k) => !['cursor', 'limit'].includes(k)) });
    return page(items, query);
  }

  const userView = (u) =>
    u.advocate ? { ...u, advocate: { ...u.advocate, status: advocates[u.id].advocateStatus, verifiedAt: advocates[u.id].verifiedAt } } : u;
  // Soft delete: status deleted, Digital ID revoked, restorable for 30 days. No reason needed (one sent is ignored).
  const softDelete = (u, bulk) => {
    Object.assign(u, { status: 'deleted' }, deletedInfo(0));
    const dig = advocates[u.id]?.digitalId;
    if (dig) Object.assign(dig, { status: 'revoked', revokedAt: now() });
    log('user.delete', 'user', u.id, bulk ? { bulk: true } : {});
  };
  if ((m = is('DELETE', '/users/:id'))) {
    const u = users.find((x) => x.id === m.id);
    if (!u) return fail(404, 'NOT_FOUND', 'User not found.');
    if (u.status === 'deleted') return fail(409, 'USER_ALREADY_DELETED', 'This account is already deleted.');
    softDelete(u, false);
    return userView(u);
  }
  if (is('POST', '/users/bulk-delete')) {
    const ids = body?.ids;
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 100)
      return invalid([{ path: 'ids', message: 'Send 1 to 100 user ids.' }]);
    if (new Set(ids).size !== ids.length) return invalid([{ path: 'ids', message: 'Each id may be listed once.' }]);
    const results = ids.map((uid) => {
      const u = users.find((x) => x.id === uid);
      if (!u) return { id: uid, result: 'not_found' };
      if (u.status === 'deleted') return { id: uid, result: 'already_deleted' };
      softDelete(u, true);
      return { id: uid, result: 'deleted' };
    });
    const deleted = results.filter((r) => r.result === 'deleted').length;
    return { deleted, skipped: results.length - deleted, results };
  }
  if ((m = is('POST', '/users/:id/restore'))) {
    const u = users.find((x) => x.id === m.id);
    if (!u) return fail(404, 'NOT_FOUND', 'User not found.');
    if (u.status !== 'deleted') return fail(409, 'USER_NOT_DELETED', 'This account is not deleted.');
    if (new Date(u.restorableUntil).getTime() <= Date.now()) return fail(409, 'RESTORE_WINDOW_PASSED', 'The 30-day restore window has passed.');
    Object.assign(u, { status: 'active', deletedAt: null, restorableUntil: null });
    const dig = advocates[u.id]?.digitalId;
    if (dig) Object.assign(dig, { status: 'active', revokedAt: null }); // same Digital ID back
    log('user.restore', 'user', u.id);
    return userView(u);
  }

  /* Admin accounts */
  if (is('GET', '/admins')) return { items: admins, nextCursor: null };
  if (is('POST', '/admins')) {
    const fields = [];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body?.email || '')) fields.push({ path: 'email', message: 'Enter a valid email.' });
    if (!body?.name?.trim()) fields.push({ path: 'name', message: 'Required.' });
    if (!body?.roles?.length) fields.push({ path: 'roles', message: 'Pick at least one role.' });
    if (fields.length) return invalid(fields);
    if (admins.some((a) => a.email === body.email)) return fail(409, 'DUPLICATE', 'An admin with this email already exists.');
    const admin = { id: uuid(), email: body.email, name: body.name, roles: body.roles, status: 'active', mfaEnabled: false, lastLoginAt: null, createdAt: now() };
    admins.push(admin);
    log('admin.create', 'admin', admin.id);
    return { admin, temporaryPassword: `Adv-${Math.random().toString(36).slice(2, 8)}-${Math.random().toString(36).slice(2, 6)}` };
  }
  if ((m = is('POST', '/admins/:id/disable'))) {
    const a = admins.find((x) => x.id === m.id);
    if (!a) return fail(404, 'NOT_FOUND', 'Admin not found.');
    if (a.id === ME.id) return fail(409, 'SELF_DISABLE', 'You cannot disable your own account.');
    if (lastSuper(a)) return fail(409, 'LAST_SUPER_ADMIN', 'At least one active super admin must remain.');
    a.status = 'disabled';
    log('admin.disable', 'admin', a.id);
    return a;
  }
  if ((m = is('PATCH', '/admins/:id'))) {
    const a = admins.find((x) => x.id === m.id);
    if (!a) return fail(404, 'NOT_FOUND', 'Admin not found.');
    const roles = body?.roles;
    const valid = Array.isArray(roles) && roles.length >= 1 && roles.length <= 3 && roles.every((r) => ['verifier', 'moderator', 'super'].includes(r));
    if (!valid) return invalid([{ path: 'roles', message: 'Pick 1 to 3 of verifier, moderator, super.' }]);
    if (!roles.includes('super') && lastSuper(a)) return fail(409, 'LAST_SUPER_ADMIN', 'At least one active super admin must remain.');
    const before = a.roles;
    a.roles = [...new Set(roles)];
    if (a.id === ME.id) ME.roles = a.roles;
    log('admin.roles_change', 'admin', a.id, { before, after: a.roles });
    return a;
  }

  /* Courts */
  const linkErrors = (c) => {
    const fields = [];
    ['websiteUrl', 'ecourtsUrl', 'causeListUrl', 'displayBoardUrl', 'sourceUrl'].forEach((k) => {
      if (c[k] && !String(c[k]).startsWith('https://')) fields.push({ path: k, message: 'Links must start with https://' });
    });
    ['saturdayRule', 'subordinateSaturdayRule'].forEach((k) => {
      if (c[k] && !RULES.includes(c[k])) fields.push({ path: k, message: 'Unknown Saturday rule.' });
    });
    return fields;
  };
  if (is('GET', '/courts')) {
    let items = courts;
    if (query.q) items = items.filter((c) => c.name.toLowerCase().includes(String(query.q).toLowerCase()));
    if (query.state) items = items.filter((c) => c.state === query.state);
    if (query.active === 'true') items = items.filter((c) => c.isActive);
    if (query.active === 'false') items = items.filter((c) => !c.isActive);
    return page(items.map(courtSummary), query);
  }
  if (is('POST', '/courts/import')) return importCsv('court', body, String(query.apply) === 'true', fail);
  if (is('POST', '/courts')) {
    const fields = ['name', 'kind', 'state'].filter((k) => !body?.[k]).map((k) => ({ path: k, message: 'Required.' }));
    fields.push(...linkErrors(body || {}));
    if (fields.length) return invalid(fields);
    if (courts.some((c) => c.name.toLowerCase() === body.name.toLowerCase())) return fail(409, 'DUPLICATE_COURT', 'A court with this name already exists.');
    const court = { id: uuid(), isActive: true, saturdayRule: 'unknown', subordinateSaturdayRule: 'unknown', createdAt: now(), updatedAt: now(), ...body };
    courts.unshift(court);
    log('court.create', 'court', court.id);
    return court;
  }
  if ((m = is('GET', '/courts/:id'))) return courts.find((c) => c.id === m.id) ?? fail(404, 'NOT_FOUND', 'Court not found.');
  if ((m = is('PATCH', '/courts/:id'))) {
    const c = courts.find((x) => x.id === m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Court not found.');
    if (body?.parentCourtId === c.id) return invalid([{ path: 'parentCourtId', message: 'A court cannot be its own parent.' }]);
    const fields = linkErrors(body || {});
    if (fields.length) return invalid(fields);
    Object.assign(c, body, { updatedAt: now() });
    log('court.update', 'court', c.id, { fields: Object.keys(body || {}) });
    return c;
  }

  /* Court holidays */
  if (is('GET', '/court-holidays')) {
    if (!query.from || !query.to) return invalid([{ path: 'from', message: 'Required.' }]);
    if ((new Date(query.to) - new Date(query.from)) / 864e5 > 366) return fail(400, 'VALIDATION_FAILED', 'The range can be at most 366 days.');
    let items = holidays.filter((h) => h.date >= query.from && h.date <= query.to);
    if (query.state) items = items.filter((h) => h.scope === 'national' || h.state === query.state);
    if (query.courtId) items = items.filter((h) => h.courtId === query.courtId);
    return { items: [...items].sort((a, b) => a.date.localeCompare(b.date)), nextCursor: null };
  }
  if (is('POST', '/court-holidays/import')) return importCsv('holiday', body, String(query.apply) === 'true', fail);
  if (is('POST', '/court-holidays')) {
    const fields = ['date', 'name', 'kind', 'scope'].filter((k) => !body?.[k]).map((k) => ({ path: k, message: 'Required.' }));
    if (body?.scope === 'state' && !body.state) fields.push({ path: 'state', message: 'Required for a state holiday.' });
    if (body?.scope === 'court' && !body.courtId) fields.push({ path: 'courtId', message: 'Required for a court holiday.' });
    if (body?.endDate && body.endDate < body.date) fields.push({ path: 'endDate', message: 'Must be on or after the start date.' });
    if (fields.length) return invalid(fields);
    const h = { id: uuid(), endDate: null, state: null, courtId: null, appliesTo: 'all', filingOpen: null, sourceUrl: null, ...body };
    holidays.push(h);
    log('court_holiday.create', 'court_holiday', h.id);
    return h;
  }
  if ((m = is('DELETE', '/court-holidays/:id'))) {
    const i = holidays.findIndex((h) => h.id === m.id);
    if (i === -1) return fail(404, 'NOT_FOUND', 'Holiday not found.');
    holidays.splice(i, 1);
    log('court_holiday.delete', 'court_holiday', m.id);
    return null;
  }

  const planRes = handlePlans({ is, body, query, fail, invalid, log, uuid, now, plans });
  if (planRes !== undefined) return planRes;
  const couponRes = handleCoupons({ is, body, query, fail, invalid, log, uuid, now, page, plans, users, couponDb });
  if (couponRes !== undefined) return couponRes;
  const payRes = handlePayments({ is, body, query, fail, invalid, log, now, page, plans, users, couponDb, payDb });
  if (payRes !== undefined) return payRes;
  const courtDataRes = handleCourtData({ is, body, query, fail, invalid, log, uuid, now, page, courts, cdb });
  if (courtDataRes !== undefined) return courtDataRes;
  const websiteRes = handleWebsite({ is, body, query, fail, invalid, log, now, page, ME, wdb });
  if (websiteRes !== undefined) return websiteRes;
  const newsRes = handleLegalNews({ is, body, query, fail, invalid, log, now, ndb, updates: x.updates });
  if (newsRes !== undefined) return newsRes;

  // Notifications, credits, SOS, court requests, limitation rules, reports, careers, legal updates, files, jobs.
  const extra = handleExtra({ method, path, is, body, query, fail, invalid, log, page, uuid, now, ME, db: { users, advocates, courts }, x });
  if (extra !== undefined) return extra;

  return fail(404, 'NOT_FOUND', `No demo route for ${method} ${path}`);
}

/** ImportResult: { applied, summary: { rows, create, update, unchanged, errors }, rows: [...] } */
function importCsv(type, text, apply, fail) {
  if (typeof text !== 'string' || !text.trim()) return fail(400, 'VALIDATION_FAILED', 'The CSV file is empty.');
  const input = parseCsv(text);
  if (input.length > 2000) return fail(400, 'VALIDATION_FAILED', 'At most 2000 rows per file.');
  const rows = input.map((r, i) => {
    const row = i + 2;
    const errors = [];
    const warnings = [];
    let action = 'create';
    let key = r.name || r.id || '';
    if (type === 'court') {
      if (!r.name) errors.push({ field: 'name', message: 'is required' });
      if (r.websiteUrl && !r.websiteUrl.startsWith('https://')) errors.push({ field: 'websiteUrl', message: 'must start with https://' });
      else if (r.websiteUrl && !/\.(gov|nic)\.in(\/|$)/.test(r.websiteUrl)) warnings.push('websiteUrl is not a .gov.in or .nic.in link');
      if (courts.some((c) => c.id === r.id || c.name === r.name)) action = 'update';
    } else {
      key = `${r.date} ${r.name}`;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) errors.push({ field: 'date', message: 'must be YYYY-MM-DD' });
      if (!r.name) errors.push({ field: 'name', message: 'is required' });
    }
    return { row, action: errors.length ? 'error' : action, key, changes: Object.keys(r).filter((k) => r[k] !== ''), errors, warnings, data: r };
  });
  const count = (a) => rows.filter((r) => r.action === a).length;
  const summary = { rows: rows.length, create: count('create'), update: count('update'), unchanged: count('unchanged'), errors: count('error') };
  if (apply && summary.errors) return fail(400, 'IMPORT_FAILED', `${summary.errors} row(s) have errors. Nothing was saved.`);
  if (apply) {
    rows.forEach(({ data: r }) => {
      if (type === 'court') {
        const patch = Object.fromEntries(Object.entries(r).filter(([k, v]) => k !== 'id' && v !== '').map(([k, v]) => [k, v === 'NULL' ? null : v]));
        const existing = courts.find((c) => c.id === r.id || c.name === r.name);
        if (existing) Object.assign(existing, patch, { updatedAt: now() });
        else courts.unshift({ id: uuid(), isActive: true, saturdayRule: 'unknown', subordinateSaturdayRule: 'unknown', createdAt: now(), updatedAt: now(), ...patch });
      } else {
        holidays.push({ id: uuid(), endDate: null, kind: 'holiday', scope: 'national', state: null, courtId: null, appliesTo: 'all', filingOpen: null, sourceUrl: null, ...r });
      }
    });
    log(`${type === 'court' ? 'court' : 'court_holiday'}.import`, type, null, { rows: rows.length });
  }
  return { applied: apply, summary, rows: rows.map(({ data, ...rest }) => rest) };
}
