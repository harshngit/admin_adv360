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

  /* Court holidays */
  listHolidays: (query) => api.get('/court-holidays', query), // 24
  createHoliday: (body) => api.post('/court-holidays', body, IDEM), // 25
  importHolidays: (csv, apply) =>
    api.post('/court-holidays/import', csv, { ...IDEM, query: apply ? { apply: true } : undefined }), // 26
  deleteHoliday: (hid) => api.delete(`/court-holidays/${id(hid)}`), // 27
};
