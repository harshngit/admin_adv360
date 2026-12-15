import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeVerification } from '../../services/normalize';

/* Endpoints 6–11: the enrolment review queue (oldest first). */

export const fetchVerification = apiThunk('verifications/fetchOne', async (id) =>
  normalizeVerification(await adminApi.getVerification(id)),
);

/** Claims the submission, then reloads it so the detail view shows the new reviewer. */
export const startReview = apiThunk('verifications/startReview', async ({ id, takeover = false }) => {
  await adminApi.startReview(id, takeover);
  return normalizeVerification(await adminApi.getVerification(id));
});

export const approveVerification = apiThunk('verifications/approve', async ({ id, rollCheck }) => {
  await adminApi.approve(id, rollCheck);
  return { id, status: 'approved' };
});

export const rejectVerification = apiThunk('verifications/reject', async ({ id, reason, fieldsToFix }) => {
  await adminApi.reject(id, reason, fieldsToFix);
  return { id, status: 'rejected' };
});

/** Short-lived signed link; not stored in Redux because it expires. */
export const fetchFileUrl = apiThunk('verifications/fileUrl', async ({ id, fileId }) => {
  const res = await adminApi.getFileUrl(id, fileId);
  return typeof res === 'string' ? res : res?.url ?? res?.signedUrl;
});

const decided = (state, { payload }) => {
  // Approved/rejected submissions leave the queue.
  state.items = state.items.filter((v) => v.id !== payload.id);
  if (state.current.data?.id === payload.id) {
    state.current.data.status = payload.status;
    state.current.data.statusLabel = payload.status === 'approved' ? 'Approved' : 'Rejected';
  }
};

const list = createListSlice('verifications', adminApi.listVerifications, {
  normalize: normalizeVerification,
  extraState: { current: { id: null, data: null, status: 'idle', error: null } },
  extraReducers: (builder) => {
    builder
      .addCase(fetchVerification.pending, (state, { meta }) => {
        const same = state.current.data?.id === meta.arg;
        state.current = { id: meta.arg, data: same ? state.current.data : null, status: 'loading', error: null };
      })
      .addCase(fetchVerification.fulfilled, (state, { payload }) => {
        if (state.current.id !== payload.id) return;
        state.current.data = payload;
        state.current.status = 'succeeded';
      })
      .addCase(fetchVerification.rejected, (state, { payload }) => {
        state.current.status = 'failed';
        state.current.error = payload;
      })
      .addCase(startReview.fulfilled, (state, { payload }) => {
        state.current.data = payload;
        const i = state.items.findIndex((v) => v.id === payload.id);
        if (i !== -1) state.items[i] = payload;
      })
      .addCase(approveVerification.fulfilled, decided)
      .addCase(rejectVerification.fulfilled, decided);
  },
});

export const { fetchList: fetchVerifications, fetchMore: fetchMoreVerifications } = list;
export default list.reducer;
