import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizePayment, normalizeSummary } from '../../config/payments';

/*
 * Payments (super only). Filtered and paged by the server; `summary` covers every page of the same
 * filters. The detail page loads one payment (with its ledger) into `current`.
 */

export const fetchPayment = apiThunk('payments/get', async (id) => normalizePayment(await adminApi.getPayment(id)));
export const refundPayment = apiThunk('payments/refund', async ({ id, reason }) => normalizePayment(await adminApi.refundPayment(id, reason)));

const list = createListSlice('payments', adminApi.listPayments, {
  normalize: normalizePayment,
  keep: { summary: (res) => normalizeSummary(res?.summary) },
  extraState: { summary: null, current: null, currentStatus: 'idle', currentError: null },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPayment.pending, (state, { meta }) => {
        state.currentStatus = 'loading';
        state.currentError = null;
        if (state.current?.id !== meta.arg) state.current = null;
      })
      .addCase(fetchPayment.fulfilled, (state, { payload }) => {
        state.currentStatus = 'succeeded';
        state.current = payload;
      })
      .addCase(fetchPayment.rejected, (state, { payload }) => {
        state.currentStatus = 'failed';
        state.currentError = payload;
      })
      .addCase(refundPayment.fulfilled, (state, { payload }) => {
        if (state.current?.id === payload.id) state.current = payload;
        // The totals change too; the list page reloads them when it is next shown.
        replaceOrDrop(state, payload);
      });
  },
});

export const { fetchList: fetchPayments, fetchMore: fetchMorePayments } = list;
export default list.reducer;
