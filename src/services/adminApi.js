// Every Advo360 admin API endpoint (see ADMIN_API_ENDPOINTS.md). Paths are relative to VITE_API_URL.
import { api } from './api';

const id = (v) => encodeURIComponent(v);
const IDEM = { idempotent: true };

export const adminApi = {
  /* Sign-in */
  login: (email, password) => api.post('/auth/login', { email, password }, { auth: false }), // 1
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }, { auth: false }), // 2
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }, { auth: false }), // 3
  changePassword: (currentPassword, newPassword) => api.post('/auth/password', { currentPassword, newPassword }), // 4
  /** Forgot password, step 1 (no sign-in). TEMPORARY: returns { resetToken, expiresAt } directly; no email/OTP yet. 10/hour. */
  forgotPassword: (identifier) => api.post('/auth/password/forgot', { identifier }, { auth: false }),
  /** Step 2: { resetToken, newPassword } → 204. Wrong/used/expired token → 422 TOKEN_INVALID. Ends every session. */
  resetPassword: (resetToken, newPassword) => api.post('/auth/password/reset', { resetToken, newPassword }, { auth: false }),
  me: () => api.get('/me'), // 5

  /* Enrolment review */
  listVerifications: (query) => api.get('/verifications', query), // 6
  getVerification: (vid) => api.get(`/verifications/${id(vid)}`), // 7
  getFileUrl: (vid, fileId) => api.get(`/verifications/${id(vid)}/files/${id(fileId)}/url`), // 8
  startReview: (vid, takeover = false) => api.post(`/verifications/${id(vid)}/start-review`, { takeover }), // 9
  approve: (vid, rollCheck) => api.post(`/verifications/${id(vid)}/approve`, { rollCheck }, IDEM), // 10
  reject: (vid, reason, fieldsToFix) => api.post(`/verifications/${id(vid)}/reject`, { reason, fieldsToFix }, IDEM), // 11

  /* Advocates */
  getAdvocate: (aid) => api.get(`/advocates/${id(aid)}`), // 12
  suspendAdvocate: (aid, reason) => api.post(`/advocates/${id(aid)}/suspend`, { reason }, IDEM), // 13
  reinstateAdvocate: (aid) => api.post(`/advocates/${id(aid)}/reinstate`, undefined, IDEM), // 14

  /* Audit */
  listAuditLogs: (query) => api.get('/audit-logs', query), // 15

  /* Admin accounts */
  listAdmins: (query) => api.get('/admins', query), // 16
  createAdmin: (body) => api.post('/admins', body), // 17
  disableAdmin: (aid) => api.post(`/admins/${id(aid)}/disable`), // 18
  updateAdminRoles: (aid, roles) => api.patch(`/admins/${id(aid)}`, { roles }), // PATCH /admins/{id} (super)

  /* App users (any admin role; every call is audited as user.list) */
  listUsers: (query) => api.get('/users', query),
  /** Soft-deletes at once (sessions end, Digital ID revoked); erased after 30 days unless restored. No body. Audited (user.delete). */
  deleteUser: (uid) => api.delete(`/users/${id(uid)}`),
  /** Up to 100 unique ids. Unknown/already-deleted ids are skipped. → { deleted, skipped, results: [{ id, result }] } */
  bulkDeleteUsers: (ids) => api.post('/users/bulk-delete', { ids }),
  restoreUser: (uid) => api.post(`/users/${id(uid)}/restore`, undefined, IDEM), // audited (user.restore)

  /* Courts */
  listCourts: (query) => api.get('/courts', query), // 19
  createCourt: (body) => api.post('/courts', body, IDEM), // 20
  getCourt: (cid) => api.get(`/courts/${id(cid)}`), // 21
  updateCourt: (cid, patch) => api.patch(`/courts/${id(cid)}`, patch), // 22
  importCourts: (csv, apply) => api.post('/courts/import', csv, { ...IDEM, query: apply ? { apply: true } : undefined }), // 23

  /* Notifications bell (own notifications only) */
  listNotifications: (query) => api.get('/notifications', query),
  unreadNotificationCount: () => api.get('/notifications/unread-count'),
  /** { ids: [...] } (1–100) or { all: true } → { updated } */
  markNotificationsRead: (body) => api.post('/notifications/read', body),
  /** Super only: test push to one app user → { notificationId, provider, deliveries } */
  testNotification: (userId) => api.post('/notifications/test', { userId }, IDEM),

  /* Advocate credits (super) */
  getCredits: (aid, query) => api.get(`/advocates/${id(aid)}/credits`, query),
  /** delta −500…500, reason required. Idempotency-Key required. Below zero → 409 CREDITS_INSUFFICIENT. */
  adjustCredits: (aid, delta, reason) => api.post(`/advocates/${id(aid)}/credits`, { delta, reason }, IDEM),

  /* App users: SOS controls (moderator, super) → { userId, sosSuspendedAt, cooldownUntil, limitLiftedUntil } */
  sosSuspendUser: (uid, reason) => api.post(`/users/${id(uid)}/sos-suspend`, { reason }),
  sosUnsuspendUser: (uid, reason) => api.post(`/users/${id(uid)}/sos-unsuspend`, { reason }),
  sosLiftLimit: (uid) => api.post(`/users/${id(uid)}/sos-limit-lift`),


  /* Limitation rules (moderator, super; approve = super) */
  listLimitationRules: (query) => api.get('/limitation-rules', query),
  createLimitationRule: (body) => api.post('/limitation-rules', body, IDEM),
  importLimitationRules: (csv, apply) =>
    api.post('/limitation-rules/import', csv, { ...IDEM, query: apply ? { apply: true } : undefined }),
  getLimitationRule: (lid) => api.get(`/limitation-rules/${id(lid)}`),
  updateLimitationRule: (lid, patch) => api.patch(`/limitation-rules/${id(lid)}`, patch),
  approveLimitationRule: (lid) => api.post(`/limitation-rules/${id(lid)}/approve`),

  /* Reports / moderation (moderator, super) */
  listReports: (query) => api.get('/reports', query),
  getReport: (rid) => api.get(`/reports/${id(rid)}`), // audited (report.view)
  /** action: dismiss | remove; note ≤ 500. 409 REPORT_ALREADY_RESOLVED. */
  resolveReport: (rid, action, note) => api.post(`/reports/${id(rid)}/resolve`, note ? { action, note } : { action }, IDEM),

  /* Careers jobs moderation (moderator, super) */
  listCareerJobs: (query) => api.get('/careers/jobs', query),
  getCareerJob: (jid) => api.get(`/careers/jobs/${id(jid)}`), // audited (job.view)
  approveCareerJob: (jid) => api.post(`/careers/jobs/${id(jid)}/approve`),
  rejectCareerJob: (jid, reason) => api.post(`/careers/jobs/${id(jid)}/reject`, { reason }),
  removeCareerJob: (jid, reason) => api.post(`/careers/jobs/${id(jid)}/remove`, { reason }),

  /* SOS monitor (moderator, super) */
  listSos: (query) => api.get('/sos', query),
  getSos: (sid) => api.get(`/sos/${id(sid)}`), // audited (sos.view)
  closeSos: (sid, reason) => api.post(`/sos/${id(sid)}/close`, { reason }),
  /** decision: confirm | dismiss; note ≤ 500 */
  reviewFalseAlert: (sid, decision, note) =>
    api.post(`/sos/${id(sid)}/false-alert/review`, note ? { decision, note } : { decision }),

  /* Legal updates (moderator, super) */
  listUpdates: (query) => api.get('/updates', query),
  createUpdate: (body) => api.post('/updates', body, IDEM),
  getUpdate: (uid) => api.get(`/updates/${id(uid)}`),
  /** Send the version you edited; another save meanwhile → 409 VERSION_CONFLICT. */
  updateUpdate: (uid, patch) => api.patch(`/updates/${id(uid)}`, patch),
  deleteUpdate: (uid) => api.delete(`/updates/${id(uid)}`), // draft/archived only (published → 409)
  listUpdateRevisions: (uid) => api.get(`/updates/${id(uid)}/revisions`),
  publishUpdate: (uid, notify) => api.post(`/updates/${id(uid)}/publish`, { originalContent: true, notify }),
  archiveUpdate: (uid) => api.post(`/updates/${id(uid)}/archive`),
  unpublishUpdate: (uid) => api.post(`/updates/${id(uid)}/unpublish`),

  /* File upload (legal update PDFs): ticket → PUT bytes → complete */
  createUploadTicket: (body) => api.post('/files/uploads', body),
  completeUpload: (fid) => api.post(`/files/${id(fid)}/complete`),

  /* Subscription plans (super). Prices are paise. */
  /** query: audience=client|advocate, includeArchived=true|false → { items, nextCursor: null } */
  listPlans: (query) => api.get('/plans', query),
  createPlan: (body) => api.post('/plans', body, IDEM),
  /** Send only changed fields; entitlements always as the full set (missing keys become unlimited). */
  updatePlan: (pid, patch) => api.patch(`/plans/${id(pid)}`, patch),
  /** Hides it for good (no restore). Free plan → 409 PLAN_FREE_LOCKED. */
  archivePlan: (pid) => api.post(`/plans/${id(pid)}/archive`),
  /** All non-archived ids of one audience, in the new order → { items } */
  reorderPlans: (ids) => api.post('/plans/reorder', { ids }),

  /* Discount coupons (super). Fixed values / caps are paise. Every call is audited. */
  /** query: assignedTo, assigned=true|false, active=true|false, q, sort=newest|most_used, cursor, limit (1–100) */
  listCoupons: (query) => api.get('/coupons', query),
  /** assignedToUserId must be an advocate (else 422 COUPON_ASSIGNEE_NOT_ADVOCATE). */
  createCoupon: (body) => api.post('/coupons', body, IDEM),
  /** code and kind can't change. { isActive: false } turns off; { assignedToUserId: null } takes it away. */
  updateCoupon: (cid, patch) => api.patch(`/coupons/${id(cid)}`, patch),
  /** Who used one coupon. query: from (incl.), to (excl.), cursor, limit. Phone/email come masked. */
  listCouponRedemptions: (cid, query) => api.get(`/coupons/${id(cid)}/redemptions`, query),
  /** Uses across coupons. query: assignedTo, couponId, from, to, cursor, limit. With assignedTo → also { summary }. */
  listAllCouponRedemptions: (query) => api.get('/coupon-redemptions', query),

  /* Payments (super). Razorpay ids, phone and email come masked. The list is audited (payment.list). */
  /**
   * query: status, from / to (createdAt, UTC), planId, couponId, couponCode, q (name / email / phone),
   * audience (client|advocate = buyer), provider (razorpay|coupon-100), userId, cursor, limit (1–100)
   * → { items, nextCursor, summary }
   */
  listPayments: (query) => api.get('/payments', query),
  /** Same item + ledger (read-only history). Audited (payment.view). */
  getPayment: (pid) => api.get(`/payments/${id(pid)}`),
  /** Full refund; ends the plan at once. Only `granted` orders. reason 3–300. */
  refundPayment: (pid, reason) => api.post(`/payments/${id(pid)}/refund`, { reason }, IDEM),
  /** Same filters as the list, max 5000 rows → CSV text. Audited (payment.export). */
  exportPaymentsCsv: (query) => api.get('/payments/export.csv', query, { raw: true }),
  /** A user's plans, newest first (cursor). Audited (user.subscriptions.view). */
  listUserSubscriptions: (uid, query) => api.get(`/users/${id(uid)}/subscriptions`, query),

  /* Court data (module 17). Money in paise. All changes are audited. */
  /** Super. { effective, overrides, envDefaults, priceTier, provider, flags: { orderAi, firPdf }, updatedAt } */
  getCourtDataSettings: () => api.get('/court-data/settings'),
  /** Super. Send only the keys to change; null = back to the server (.env) default. */
  updateCourtDataSettings: (patch) => api.put('/court-data/settings', patch),
  /** Super. { budget (today), today, month, topUsers, links } */
  getCourtDataUsage: () => api.get('/court-data/usage'),
  /** Super, moderator. CNR prefix → court. query: source (auto|advocate|admin), cursor, limit */
  listCourtEstablishments: (query) => api.get('/court-establishments', query),
  /** code like MHPU01. Admin mappings win over auto / advocate. */
  mapCourtEstablishment: (code, courtId) => api.put(`/court-establishments/${id(code)}`, { courtId }),
  /** Super, moderator. query: mapped (true|false), state (provider code), q (≥ 2), cursor, limit */
  listCourtComplexes: (query) => api.get('/court-directory/complexes', query),
  /**
   * One complex's courtrooms with judge names + history (free, from our saved copy).
   * query: includeInactive=true also lists courtrooms no longer on eCourts. → { complex, source, courtrooms }
   */
  listComplexCourtrooms: (cid, query) => api.get(`/court-directory/complexes/${id(cid)}/courtrooms`, query),
  /** courtId null = unlink. Admin links are never overwritten by the weekly walk. */
  mapCourtComplex: (cid, courtId) => api.put(`/court-directory/complexes/${id(cid)}/court`, { courtId }),
  /** Free call. 422 COURT_DATA_NOT_ENABLED, 502 provider error. */
  refreshCourtComplex: (cid) => api.post(`/court-directory/complexes/${id(cid)}/refresh`),
  /** Super. Starts a full walk → 202 status. 409 COURT_DIRECTORY_RUNNING, 422 COURT_DATA_NOT_ENABLED. */
  startCourtDirectorySync: () => api.post('/court-directory/sync'),
  /** { providerEnabled, run, complexes, courtrooms } */
  getCourtDirectoryStatus: () => api.get('/court-directory/status'),
  /**
   * Any admin. Every court with its links grouped by type (live_stream / vc_link / display_board), incl. hidden and
   * broken ones, plus the last website search (discovery). Not paged. query: type, status, state, q (≥ 2)
   */
  listLiveStreamCourts: (query) => api.get('/live-streams', query),
  /** Super, moderator. Flat list (old route). query: courtId, cursor, limit */
  listCourtLiveStreams: (query) => api.get('/court-live-streams', query),
  /**
   * { courtId, title, url, type, sortOrder?, isActive?, officialYoutube? }. Only https *.gov.in / *.nic.in, official YouTube,
   * or *.allahabadhighcourt.in for Allahabad HC. Not checked by the server, so sites that block it can still be added.
   */
  createCourtLiveStream: (body) => api.post('/court-live-streams', body, IDEM),
  /** Super, moderator. Website search results per court (SC + High Courts). */
  listLiveStreamDiscovery: () => api.get('/court-live-streams/discovery'),
  /** Re-run one court's search now (can take a minute; a 504 can come while it still finishes). */
  runLiveStreamDiscovery: (courtId) => api.post(`/court-live-streams/discovery/${id(courtId)}/run`),
  updateCourtLiveStream: (lid, patch) => api.patch(`/court-live-streams/${id(lid)}`, patch),
  /** Soft delete → 204 */
  deleteCourtLiveStream: (lid) => api.delete(`/court-live-streams/${id(lid)}`),

  /* Website contact messages (moderator, super). Every change is audited. */
  /** query: status (new|read|replied|spam), from / to (YYYY-MM-DD, India time, both included), q, limit (1–50), cursor */
  listContactSubmissions: (query) => api.get('/contact-submissions', query),
  /** Full message: + message, consentAt, internalNote, userAgent, handledBy, handledAt */
  getContactSubmission: (cid) => api.get(`/contact-submissions/${id(cid)}`),
  /** { status?, internalNote? } (at least one). Sets handledBy / handledAt to you. */
  updateContactSubmission: (cid, patch) => api.patch(`/contact-submissions/${id(cid)}`, patch),

  /* Legal pages for the website (moderator: create / edit / delete drafts; super: also publish) */
  listLegalPages: () => api.get('/legal-pages'),
  /** + content (the working draft, Markdown) and versions (published, newest first) */
  getLegalPage: (slug) => api.get(`/legal-pages/${id(slug)}`),
  /** { slug, title, content? } → draft. 409 SLUG_TAKEN */
  createLegalPage: (body) => api.post('/legal-pages', body, IDEM),
  /** Save the draft; the live version stays until publish. { title, content } */
  saveLegalPage: (slug, body) => api.put(`/legal-pages/${id(slug)}`, body),
  /** Super only. 422 EMPTY_CONTENT, 409 NOTHING_TO_PUBLISH */
  publishLegalPage: (slug) => api.post(`/legal-pages/${id(slug)}/publish`),
  /** Never-published pages only → 204. 409 PAGE_PUBLISHED */
  deleteLegalPage: (slug) => api.delete(`/legal-pages/${id(slug)}`),
  /** { slug, version, title, content, contentHtml, publishedAt, publishedBy } */
  getLegalPageVersion: (slug, version) => api.get(`/legal-pages/${id(slug)}/versions/${id(version)}`),

  /* Legal news import (GNews). Moderator + super; running an import is super only. Every change is audited. */
  /** provider, keyConfigured, showFullContent, autoPublish, callsToday, cap, stoppedToday, stopReason, lastRunAt, lastSuccessAt, lastRun */
  getLegalNewsStatus: () => api.get('/legal-news/status'),
  /** Super. Uses up to 7 of today's calls → the run report. */
  runLegalNewsImport: () => api.post('/legal-news/import', undefined, IDEM),
  /** { keywords, politicsKeywords, allowedPhrases, blockedWords, trustedPublishers } */
  getLegalNewsFilters: () => api.get('/legal-news/filters'),
  /** Each list sent replaces the stored one (saved lower case). keywords can't be empty. */
  updateLegalNewsFilters: (patch) => api.put('/legal-news/filters', patch),
  /** { items: [{ host, reason, createdAt, hiddenItems }] } */
  listBlockedPublishers: () => api.get('/legal-news/publishers/blocked'),
  /** { host, reason? }: a full link works too. Hides all their items at once. */
  blockPublisher: (host, reason) => api.post('/legal-news/publishers/blocked', reason ? { host, reason } : { host }, IDEM),
  /** 204; their items show again (except ones taken down one by one). 404 if not blocked. */
  unblockPublisher: (host) => api.delete('/legal-news/publishers/blocked', { query: { host } }),
  /** Hide one news item for good (a later import never brings it back). reason ≤ 300. 409 if already taken down. */
  takedownLegalNews: (nid, reason) => api.post(`/legal-news/${id(nid)}/takedown`, { reason }),

  /* Background jobs (super) */
  listBackgroundJobs: () => api.get('/jobs'),
};
