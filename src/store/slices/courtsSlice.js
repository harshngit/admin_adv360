import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeCourt, toList } from '../../services/normalize';

/* Endpoints 19–23: the court directory. */

/** Full court record (the list only returns a summary). Used to fill the edit form. */
export const fetchCourt = apiThunk('courts/fetchOne', async (id) => normalizeCourt(await adminApi.getCourt(id)));

export const createCourt = apiThunk('courts/create', async (body) => normalizeCourt(await adminApi.createCourt(body)));

/** Send only the changed fields; null clears a field. */
export const updateCourt = apiThunk('courts/update', async ({ id, patch }) => {
  const res = await adminApi.updateCourt(id, patch);
  return res && typeof res === 'object' ? normalizeCourt({ id, ...patch, ...res }) : normalizeCourt({ id, ...patch });
});

/** CSV import: apply=false previews, apply=true saves (all or nothing). */
export const importCourts = apiThunk('courts/import', ({ csv, apply }) => adminApi.importCourts(csv, apply));

/** Active courts for pickers (parent court, holiday court). First 100 only. */
export const fetchCourtOptions = apiThunk(
  'courts/options',
  async () => toList(await adminApi.listCourts({ active: 'true', limit: 100 })).items.map(normalizeCourt),
  { condition: (_, { getState }) => getState().courts.options.status === 'idle' },
);

const list = createListSlice('courts', adminApi.listCourts, {
  normalize: normalizeCourt,
  extraState: { options: { items: [], status: 'idle' } },
  extraReducers: (builder) => {
    const upsert = (state, { payload }) => {
      const i = state.items.findIndex((c) => c.id === payload.id);
      if (i === -1) state.items.unshift(payload);
      else state.items[i] = { ...state.items[i], ...payload };
      state.options.status = 'idle'; // pickers refetch next time
    };
    builder
      .addCase(createCourt.fulfilled, upsert)
      .addCase(updateCourt.fulfilled, upsert)
      .addCase(importCourts.fulfilled, (state, { meta }) => {
        if (meta.arg.apply) state.options.status = 'idle';
      })
      .addCase(fetchCourtOptions.pending, (state) => {
        state.options.status = 'loading';
      })
      .addCase(fetchCourtOptions.fulfilled, (state, { payload }) => {
        state.options = { items: payload, status: 'succeeded' };
      })
      .addCase(fetchCourtOptions.rejected, (state) => {
        state.options.status = 'failed';
      });
  },
});

export const { fetchList: fetchCourts, fetchMore: fetchMoreCourts } = list;
export default list.reducer;
