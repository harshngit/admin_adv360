import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* Legal updates: draft → publish → archive, with revisions. Edits send the version they started from. */

export const fetchUpdate = apiThunk('legalUpdates/fetchOne', (id) => adminApi.getUpdate(id));
export const createUpdate = apiThunk('legalUpdates/create', (body) => adminApi.createUpdate(body));
/** patch must include `version` (the one you edited). Another save meanwhile → 409 VERSION_CONFLICT. */
export const saveUpdate = apiThunk('legalUpdates/save', ({ id, patch }) => adminApi.updateUpdate(id, patch));
export const deleteUpdate = apiThunk('legalUpdates/delete', async (id) => {
  await adminApi.deleteUpdate(id);
  return id;
});
export const publishUpdate = apiThunk('legalUpdates/publish', ({ id, notify }) => adminApi.publishUpdate(id, notify));
export const archiveUpdate = apiThunk('legalUpdates/archive', (id) => adminApi.archiveUpdate(id));
export const unpublishUpdate = apiThunk('legalUpdates/unpublish', (id) => adminApi.unpublishUpdate(id));
export const fetchRevisions = apiThunk('legalUpdates/revisions', async (id) => (await adminApi.listUpdateRevisions(id))?.items ?? []);

const put = (state, { payload }) => {
  if (state.current.id === payload.id) {
    state.current.data = payload;
    state.current.status = 'succeeded';
  }
  replaceOrDrop(state, payload);
};

const list = createListSlice('legalUpdates', adminApi.listUpdates, {
  extraState: { current: { id: null, data: null, status: 'idle', error: null } },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUpdate.pending, (state, { meta }) => {
        state.current = { id: meta.arg, data: state.current.id === meta.arg ? state.current.data : null, status: 'loading', error: null };
      })
      .addCase(fetchUpdate.fulfilled, put)
      .addCase(fetchUpdate.rejected, (state, { payload, meta }) => {
        if (state.current.id !== meta.arg) return;
        state.current.status = 'failed';
        state.current.error = payload;
      })
      .addCase(createUpdate.fulfilled, (state, { payload }) => {
        state.current = { id: payload.id, data: payload, status: 'succeeded', error: null };
        if (!state.params.status || state.params.status === 'draft') state.items.unshift(payload);
      })
      .addCase(saveUpdate.fulfilled, put)
      .addCase(publishUpdate.fulfilled, put)
      .addCase(archiveUpdate.fulfilled, put)
      .addCase(unpublishUpdate.fulfilled, put)
      .addCase(deleteUpdate.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((u) => u.id !== payload);
        if (state.current.id === payload) state.current = { id: null, data: null, status: 'idle', error: null };
      });
  },
});

export const { fetchList: fetchUpdates, fetchMore: fetchMoreUpdates } = list;
export default list.reducer;
