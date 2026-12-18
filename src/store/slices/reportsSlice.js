import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* Moderation inbox: user reports on chat messages, job listings and open requests. */

/** One report with the reported item (audited as report.view). */
export const fetchReport = apiThunk('reports/fetchOne', (id) => adminApi.getReport(id));

/** action: 'dismiss' (close this report) | 'remove' (take the item down; closes all its open reports). */
export const resolveReport = apiThunk('reports/resolve', ({ id, action, note }) => adminApi.resolveReport(id, action, note));

const list = createListSlice('reports', adminApi.listReports, {
  extraState: { current: { id: null, data: null, status: 'idle', error: null } },
  extraReducers: (builder) => {
    builder
      .addCase(fetchReport.pending, (state, { meta }) => {
        state.current = { id: meta.arg, data: state.current.id === meta.arg ? state.current.data : null, status: 'loading', error: null };
      })
      .addCase(fetchReport.fulfilled, (state, { payload, meta }) => {
        if (state.current.id !== meta.arg) return;
        state.current.data = payload;
        state.current.status = 'succeeded';
      })
      .addCase(fetchReport.rejected, (state, { payload, meta }) => {
        if (state.current.id !== meta.arg) return;
        state.current.status = 'failed';
        state.current.error = payload;
      })
      .addCase(resolveReport.fulfilled, (state, { payload }) => {
        if (state.current.id === payload.id) state.current.data = payload;
        // A remove closes every open report on the same item.
        const sameTarget = payload.status === 'actioned' ? payload.targetId : null;
        state.items
          .filter((r) => r.id !== payload.id && sameTarget && r.targetId === sameTarget && r.status === 'open')
          .forEach((r) => replaceOrDrop(state, { ...r, status: 'actioned', resolution: payload.resolution }));
        replaceOrDrop(state, payload);
      });
  },
});

export const { fetchList: fetchReports, fetchMore: fetchMoreReports } = list;
export default list.reducer;
