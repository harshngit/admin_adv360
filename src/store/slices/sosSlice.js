import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeSos, toList } from '../../services/normalize';

/* SOS monitor (moderator, super). The list filter `status` accepts a real status or 'open'. */

export const fetchSosIncident = apiThunk('sos/fetchOne', async (id) => normalizeSos(await adminApi.getSos(id))); // audited (sos.view)
export const closeSos = apiThunk('sos/close', async ({ id, reason }) => normalizeSos(await adminApi.closeSos(id, reason)));
/** decision: 'confirm' (false alert: 24 h cooldown; 2 in 90 days suspends their SOS) | 'dismiss' */
export const reviewFalseAlert = apiThunk('sos/reviewFalseAlert', async ({ id, decision, note }) =>
  normalizeSos(await adminApi.reviewFalseAlert(id, decision, note)),
);

/** Open incidents for the top-bar pill, sidebar badge and dashboard banner. */
export const fetchOpenSos = apiThunk('sos/open', async () =>
  toList(await adminApi.listSos({ status: 'open', limit: 100 })).items.map(normalizeSos),
);

const put = (state, { payload }) => {
  if (state.current.id === payload.id) {
    state.current.data = payload;
    state.current.status = 'succeeded';
  }
  const i = state.items.findIndex((s) => s.id === payload.id);
  if (i !== -1) state.items[i] = { ...state.items[i], ...payload };
  state.open.items = payload.open
    ? [payload, ...state.open.items.filter((s) => s.id !== payload.id)]
    : state.open.items.filter((s) => s.id !== payload.id);
};

const list = createListSlice('sos', adminApi.listSos, {
  normalize: normalizeSos,
  extraState: {
    current: { id: null, data: null, status: 'idle', error: null },
    open: { items: [], status: 'idle' },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSosIncident.pending, (state, { meta }) => {
        state.current = { id: meta.arg, data: state.current.id === meta.arg ? state.current.data : null, status: 'loading', error: null };
      })
      .addCase(fetchSosIncident.fulfilled, put)
      .addCase(fetchSosIncident.rejected, (state, { payload, meta }) => {
        if (state.current.id !== meta.arg) return;
        state.current.status = 'failed';
        state.current.error = payload;
      })
      .addCase(closeSos.fulfilled, put)
      .addCase(reviewFalseAlert.fulfilled, put)
      .addCase(fetchOpenSos.fulfilled, (state, { payload }) => {
        state.open = { items: payload, status: 'succeeded' };
      })
      .addCase(fetchOpenSos.rejected, (state) => {
        state.open.status = 'failed';
      });
  },
});

export const { fetchList: fetchSos, fetchMore: fetchMoreSos } = list;
export default list.reducer;
