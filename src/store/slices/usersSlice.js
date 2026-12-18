import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeUser } from '../../services/normalize';

/* GET /users: clients and advocates, newest first. Every call is audited (user.list). */

/** DELETE /users/{id} (no body). 409 USER_ALREADY_DELETED. Returns the user with status deleted. */
export const deleteUser = apiThunk('users/delete', async (id) => normalizeUser(await adminApi.deleteUser(id)));

export const BULK_LIMIT = 100;

/**
 * POST /users/bulk-delete in batches of 100. Each user is deleted (and restorable) individually;
 * unknown or already-deleted ids are skipped and reported, not treated as errors.
 * Resolves with { deleted, skipped, results: [{ id, result }] } across all batches.
 */
export const bulkDeleteUsers = apiThunk('users/bulkDelete', async (ids) => {
  const unique = [...new Set(ids)];
  const out = { deleted: 0, skipped: 0, results: [] };
  for (let i = 0; i < unique.length; i += BULK_LIMIT) {
    const res = await adminApi.bulkDeleteUsers(unique.slice(i, i + BULK_LIMIT));
    const results = Array.isArray(res?.results) ? res.results : [];
    out.results.push(...results);
    out.deleted += res?.deleted ?? results.filter((r) => r.result === 'deleted').length;
    out.skipped += res?.skipped ?? results.filter((r) => r.result !== 'deleted').length;
  }
  return out;
});

/*
 * SOS controls (moderator, super). Each returns { userId, sosSuspendedAt, cooldownUntil, limitLiftedUntil }.
 * The user list doesn't include SOS state, so the last known state per user is kept in `sosState`.
 */
export const sosSuspendUser = apiThunk('users/sosSuspend', ({ id, reason }) => adminApi.sosSuspendUser(id, reason));
export const sosUnsuspendUser = apiThunk('users/sosUnsuspend', ({ id, reason }) => adminApi.sosUnsuspendUser(id, reason));
export const sosLiftLimit = apiThunk('users/sosLiftLimit', (id) => adminApi.sosLiftLimit(id));

/** POST /users/{id}/restore. 409 USER_NOT_DELETED or RESTORE_WINDOW_PASSED (after 30 days). */
export const restoreUser = apiThunk('users/restore', async (id) => normalizeUser(await adminApi.restoreUser(id)));

const replace = (state, { payload }) => {
  const i = state.items.findIndex((u) => u.id === payload.id);
  if (i !== -1) state.items[i] = payload;
};

const putSos = (state, { payload, meta }) => {
  const id = payload?.userId ?? meta.arg?.id ?? meta.arg;
  state.sosState[id] = payload;
};

const list = createListSlice('users', adminApi.listUsers, {
  normalize: normalizeUser,
  extraState: { sosState: {} },
  extraReducers: (builder) => {
    builder
      .addCase(sosSuspendUser.fulfilled, putSos)
      .addCase(sosUnsuspendUser.fulfilled, putSos)
      .addCase(sosLiftLimit.fulfilled, putSos)
      .addCase(deleteUser.fulfilled, replace)
      .addCase(restoreUser.fulfilled, replace)
      .addCase(bulkDeleteUsers.fulfilled, (state, { payload }) => {
        // The response has no user objects (so no restore date yet); mark them deleted until the list reloads.
        const done = new Set(payload.results.filter((r) => r.result === 'deleted').map((r) => r.id));
        state.items.forEach((u) => {
          if (done.has(u.id)) Object.assign(u, { status: 'deleted', deleted: true, canRestore: true });
        });
      });
  },
});

export const { fetchList: fetchUsers, fetchMore: fetchMoreUsers } = list;
export default list.reducer;
