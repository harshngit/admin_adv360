import { createSlice } from '@reduxjs/toolkit';
import { apiThunk } from '../apiThunk';
import { adminApi } from '../../services/adminApi';

/* Background jobs (super): last run + report for each periodic job. Read-only. */

export const fetchBackgroundJobs = apiThunk('backgroundJobs/fetch', () => adminApi.listBackgroundJobs());

const slice = createSlice({
  name: 'backgroundJobs',
  initialState: { purgeMode: null, pushProvider: null, items: [], status: 'idle', error: null, loadedAt: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBackgroundJobs.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchBackgroundJobs.fulfilled, (state, { payload }) => {
        state.status = 'succeeded';
        state.purgeMode = payload?.purgeMode ?? null;
        state.pushProvider = payload?.pushProvider ?? null;
        state.items = payload?.items ?? [];
        state.loadedAt = new Date().toISOString();
      })
      .addCase(fetchBackgroundJobs.rejected, (state, { payload }) => {
        state.status = 'failed';
        state.error = payload;
      });
  },
});

export default slice.reducer;
