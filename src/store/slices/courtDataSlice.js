import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/*
 * Court data lists (module 17): CNR codes → courts and the eCourts court directory.
 * Settings, usage and live-stream links (one unpaged grouped list) are loaded straight on their pages.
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

export const courtEstablishmentsReducer = establishments.reducer;
export const courtComplexesReducer = complexes.reducer;
