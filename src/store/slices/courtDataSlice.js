import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/*
 * Court data lists (module 17): CNR codes → courts, the eCourts court directory, and live-stream links.
 * Settings and usage are one-off reads, loaded straight on their page.
 */

/* CNR codes (establishments): keyed by `code`, not id. */
export const mapEstablishment = apiThunk('courtEstablishments/map', ({ code, courtId }) => adminApi.mapCourtEstablishment(code, courtId));
const establishments = createListSlice('courtEstablishments', adminApi.listCourtEstablishments, {
  normalize: (e) => ({ ...e, id: e.code }),
  extraReducers: (builder) => {
    builder.addCase(mapEstablishment.fulfilled, (state, { payload }) =>
      replaceOrDrop(state, { ...payload, id: payload.code }, (e, p) => !p.source || e.source === p.source));
  },
});
export const { fetchList: fetchEstablishments, fetchMore: fetchMoreEstablishments } = establishments;

/* Court directory complexes */
export const mapComplex = apiThunk('courtComplexes/map', ({ id, courtId }) => adminApi.mapCourtComplex(id, courtId));
export const refreshComplex = apiThunk('courtComplexes/refresh', (id) => adminApi.refreshCourtComplex(id));
const linkedMatches = (c, p) => p.mapped === undefined || String(Boolean(c.court)) === String(p.mapped);
const complexes = createListSlice('courtComplexes', adminApi.listCourtComplexes, {
  extraReducers: (builder) => {
    builder
      .addCase(mapComplex.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, linkedMatches))
      .addCase(refreshComplex.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, () => true));
  },
});
export const { fetchList: fetchComplexes, fetchMore: fetchMoreComplexes } = complexes;

/* Live-stream links */
export const createStream = apiThunk('courtLiveStreams/create', (body) => adminApi.createCourtLiveStream(body));
export const updateStream = apiThunk('courtLiveStreams/update', ({ id, patch }) => adminApi.updateCourtLiveStream(id, patch));
export const deleteStream = apiThunk('courtLiveStreams/delete', async (id) => {
  await adminApi.deleteCourtLiveStream(id);
  return id;
});
const streams = createListSlice('courtLiveStreams', adminApi.listCourtLiveStreams, {
  extraReducers: (builder) => {
    builder
      .addCase(createStream.fulfilled, (state, { payload }) => {
        if (!state.params.courtId || state.params.courtId === payload.courtId) state.items.unshift(payload);
      })
      .addCase(updateStream.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, () => true))
      .addCase(deleteStream.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((s) => s.id !== payload);
      });
  },
});
export const { fetchList: fetchStreams, fetchMore: fetchMoreStreams } = streams;

export const courtEstablishmentsReducer = establishments.reducer;
export const courtComplexesReducer = complexes.reducer;
export const courtLiveStreamsReducer = streams.reducer;
