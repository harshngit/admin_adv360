// Maps admin API responses onto the shapes the UI uses.
// Source of truth: https://api.advsos360.com/docs/openapi.json (components.schemas.Admin*, AuditLog,
// ImportResult). If the API changes a field, fix it here only.
import { hoursSince } from '../utils/helpers';

const first = (...vals) => vals.find((v) => v !== undefined && v !== null && v !== '');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Lists come back as { items, nextCursor }. */
export function toList(res) {
  if (Array.isArray(res)) return { items: res, nextCursor: null };
  return { items: res?.items ?? [], nextCursor: res?.nextCursor ?? null };
}

/** Single objects may be wrapped, e.g. { admin: {...} }. */
export const unwrap = (res, ...keys) => first(...keys.map((k) => res?.[k])) ?? res ?? {};

export const humanize = (s) =>
  s == null || s === '' ? '' : String(s).replace(/[_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());

/* Roles: API uses verifier | moderator | super; the UI shows labels. */
export const ROLE_LABEL = { super: 'Super Admin', verifier: 'Verifier', moderator: 'Moderator' };
export const ROLE_KEY = Object.fromEntries(Object.entries(ROLE_LABEL).map(([k, v]) => [v, k]));
export const roleLabels = (roles = []) => roles.map((r) => ROLE_LABEL[r] || r);

/* State Bar Council codes used by the app's enrolment form. */
export const BAR_COUNCILS = {
  AP: 'Andhra Pradesh', ASM: 'Assam', BIH: 'Bihar', CG: 'Chhattisgarh', DEL: 'Delhi', GUJ: 'Gujarat',
  HP: 'Himachal Pradesh', JK: 'Jammu & Kashmir', JH: 'Jharkhand', KAR: 'Karnataka', KER: 'Kerala',
  MP: 'Madhya Pradesh', MAH: 'Maharashtra & Goa', MN: 'Manipur', ML: 'Meghalaya', OR: 'Odisha',
  PH: 'Punjab & Haryana', RAJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu', TS: 'Telangana', TR: 'Tripura',
  UP: 'Uttar Pradesh', UK: 'Uttarakhand', WB: 'West Bengal',
};
export const councilName = (code) => (code ? BAR_COUNCILS[code] || code : '');

export function normalizeAdmin(raw) {
  const a = unwrap(raw, 'admin');
  return {
    ...a,
    id: a.id,
    email: a.email,
    name: first(a.name, a.email),
    roles: Array.isArray(a.roles) ? a.roles : [],
    status: a.status === 'disabled' ? 'Disabled' : 'Active',
    lastLoginAt: a.lastLoginAt,
    createdAt: a.createdAt,
  };
}

export const VERIFICATION_STATUS = {
  submitted: 'Submitted',
  in_review: 'In review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const DOC_LABEL = {
  photo: 'Profile photo',
  certificate: 'Enrolment certificate',
  idFront: 'Bar Council ID (front)',
  idBack: 'Bar Council ID (back)',
};

/** documents is an object keyed by type ({ photo, certificate, idFront, idBack }); the UI wants a list. */
function toFiles(docs) {
  if (Array.isArray(docs)) return docs.map((d) => ({ ...d, id: first(d.fileId, d.id) }));
  if (!isObj(docs)) return [];
  return Object.entries(docs)
    .filter(([, d]) => isObj(d))
    .map(([kind, d]) => ({ ...d, id: first(d.fileId, d.id), kind, name: DOC_LABEL[kind] || humanize(kind) }));
}

/** Handles both VerificationQueueItem (list) and AdminVerification (detail). */
export function normalizeVerification(raw) {
  const v = raw ?? {};
  const account = isObj(v.account) ? v.account : {};
  const details = isObj(v.details) ? v.details : {};
  const court = isObj(v.court) ? v.court : {};
  const reviewer = isObj(v.reviewer) ? v.reviewer : null;
  const submittedAt = v.submittedAt;
  return {
    ...v,
    statusLabel: VERIFICATION_STATUS[v.status] || humanize(v.status),
    name: first(v.name, account.fullName, details.rollName, v.rollName, 'Unnamed applicant'),
    rollName: first(v.rollName, details.rollName),
    email: account.email,
    phone: account.phone,
    enrolmentNo: first(v.enrolmentNo, details.enrolmentNo),
    council: first(v.stateBarCouncil, details.stateBarCouncil),
    courtName: court.name,
    state: court.state,
    district: court.district,
    submittedAt,
    overdue: typeof v.overdue === 'boolean' ? v.overdue : hoursSince(submittedAt) > 24,
    claimedBy: reviewer ? first(reviewer.name, 'Another admin') : null,
    claimedById: reviewer?.id ?? null,
    details,
    files: toFiles(v.documents),
    history: Array.isArray(v.history) ? v.history : [],
    digitalId: isObj(v.digitalId) ? v.digitalId : null,
  };
}

export const ADVOCATE_STATUS = {
  not_started: 'Not started', pending: 'Pending', verified: 'Verified', rejected: 'Rejected', suspended: 'Suspended',
};

export function normalizeAdvocate(raw) {
  const a = unwrap(raw, 'advocate');
  const status = first(a.advocateStatus, a.status);
  return {
    ...a,
    name: first(a.fullName, a.rollName, 'Unnamed advocate'),
    status,
    statusLabel: ADVOCATE_STATUS[status] || humanize(status),
    council: a.stateBarCouncil,
    suspended: status === 'suspended',
    digitalId: isObj(a.digitalId) ? a.digitalId : null,
    submissions: Array.isArray(a.submissions) ? a.submissions : [],
  };
}

/** AdminUserItem: a client or advocate account. */
export function normalizeUser(u) {
  const adv = isObj(u.advocate) ? u.advocate : null;
  return {
    ...u,
    name: first(u.fullName, u.email, u.phone, 'Unnamed user'),
    advocate: adv,
    advocateStatus: adv?.status ?? null,
    deletionRequested: Boolean(u.deletionRequestedAt),
    deleted: u.status === 'deleted',
    // Deleted accounts can be restored until restorableUntil (30 days); after that the data is erased.
    canRestore: u.status === 'deleted' && Boolean(u.restorableUntil) && new Date(u.restorableUntil).getTime() > Date.now(),
  };
}

export const COURT_KINDS = [
  'supreme_court', 'high_court', 'district_court', 'sessions_court', 'magistrate_court', 'civil_judge_senior',
  'civil_judge_junior', 'civil_court', 'family_court', 'tribunal', 'consumer_commission', 'commercial', 'fast_track',
  'juvenile_justice_board', 'labour_industrial', 'gram_nyayalaya', 'small_causes', 'cooperative', 'special_court',
  'railway', 'court_complex', 'other',
];

/* ------------------------------ SOS ------------------------------ */

export const SOS_STATUS = {
  countdown: 'Countdown', active: 'Active', responding: 'Responding', resolved: 'Resolved', cancelled: 'Cancelled', false_alert: 'False alert',
};
export const SOS_OPEN = ['countdown', 'active', 'responding'];

/**
 * The admin SOS list/detail are typed loosely in the spec (additionalProperties), so this reads the
 * app-side SosIncident fields plus likely admin extras (requester, calls, reports, timeline).
 */
export function normalizeSos(raw) {
  const s = raw ?? {};
  const req = first(s.requester, s.user, s.raisedBy);
  const requester = isObj(req) ? req : null;
  const counts = isObj(s.counts) ? s.counts : {};
  const loc = first(s.lastLocation, s.location);
  const reports = first(s.falseAlertReports, s.reports);
  return {
    ...s,
    statusLabel: SOS_STATUS[s.status] || humanize(s.status),
    open: SOS_OPEN.includes(s.status),
    createdAt: first(s.createdAt, s.raisedAt),
    requesterName: first(requester?.name, requester?.fullName, s.requesterName, 'Unknown user'),
    requesterId: first(requester?.id, s.requesterId),
    requesterPhone: first(requester?.phone, s.requesterPhone),
    counts: { notified: counts.notified ?? 0, seen: counts.seen ?? 0, accepted: counts.accepted ?? 0, reached: counts.reached ?? 0 },
    responders: Array.isArray(s.responders) ? s.responders : [],
    location: isObj(loc) && loc.lat != null ? loc : null,
    falseAlertReports: Array.isArray(reports) ? reports : [],
    falseAlertReported: Boolean(first(s.falseAlertReported, Array.isArray(reports) && reports.length > 0 ? true : undefined)),
    calls: Array.isArray(s.calls) ? s.calls : [],
    timeline: Array.isArray(s.timeline) ? s.timeline : Array.isArray(s.events) ? s.events : [],
    // Search ring 1–7 km (null = still in countdown); `band` carries the same value.
    currentRingKm: s.currentRingKm ?? (Number.isFinite(s.band) ? s.band : null),
    nextRingAt: s.nextRingAt ?? null,
    hasMessage: Boolean(s.hasMessage),
    messageType: s.messageType ?? null,
  };
}

/* ------------------------------ Notifications ------------------------------ */

/** Where each admin notification type links to. data holds ids only. */
export function notificationLink(n) {
  const d = n?.data || {};
  switch (n?.type) {
    case 'verification.submitted':
    case 'verification.overdue':
      return d.submissionId ? `/verifications/${encodeURIComponent(d.submissionId)}` : '/verifications';
    case 'sos.false_alert':
    case 'sos.unanswered':
      return d.incidentId || d.sosId ? `/sos/${encodeURIComponent(d.incidentId || d.sosId)}` : '/sos';
    case 'content.reported':
    case 'open_request.reported':
      return d.reportId ? `/moderation?report=${encodeURIComponent(d.reportId)}` : '/moderation';
    // "New website contact message": the notification carries no text, so open the message.
    case 'contact.submitted':
    case 'contact.new':
    case 'contact_submission.new':
    case 'contact_submission.created':
      return '/contact-messages';
    case 'job.submitted':
    case 'job.reported':
      return d.jobId ? `/careers-jobs?job=${encodeURIComponent(d.jobId)}` : '/careers-jobs';
    default:
      // The contact notification's type isn't documented yet; its title is "New website contact message".
      // GNews alerts (quota reached, key invalid, verify email, no full content) open the news import page.
      if (/gnews/i.test(`${n?.type || ''} ${n?.title || ''}`)) return '/news-import';
      return /website contact message/i.test(n?.title || '') ? '/contact-messages' : null;
  }
}

/** The court list returns a summary ({ id, name, kind, district, state, city, highCourt, isActive }); GET /courts/{id} returns every field. */
export function normalizeCourt(raw) {
  const c = unwrap(raw, 'court');
  return { ...c, isActive: c.isActive !== false, highCourtName: c.highCourt?.name };
}

export function normalizeAudit(raw) {
  return { ...raw, at: first(raw.createdAt, raw.at), meta: isObj(raw.meta) ? raw.meta : {} };
}

/**
 * ImportResult → { applied, counts: [[label, n]], errorCount, problems: [{ row, key, message }], warnings: [...] }
 */
export function summarizeImport(res) {
  const s = res?.summary ?? {};
  const rows = Array.isArray(res?.rows) ? res.rows : [];
  const problems = rows.flatMap((r) =>
    (r.errors || []).map((e) => ({ row: r.row, key: r.key, message: e.field ? `${e.field}: ${e.message}` : e.message })),
  );
  const warnings = rows.flatMap((r) => (r.warnings || []).map((w) => ({ row: r.row, key: r.key, message: w })));
  return {
    applied: Boolean(res?.applied),
    counts: [['Rows', s.rows], ['New', s.create], ['Updated', s.update], ['Unchanged', s.unchanged], ['Errors', s.errors]].filter(
      ([, n]) => n !== undefined,
    ),
    errorCount: s.errors ?? problems.length,
    problems,
    warnings,
  };
}
