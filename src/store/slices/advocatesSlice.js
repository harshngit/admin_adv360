import { createSlice } from '@reduxjs/toolkit';
import { apiThunk } from '../apiThunk';
import { adminApi } from '../../services/adminApi';
import { normalizeAdvocate } from '../../services/normalize';

/* Endpoints 12–14. The API has no advocate list, so profiles are cached by id. */

export const fetchAdvocate = apiThunk('advocates/fetchOne', async (id) => normalizeAdvocate(await adminApi.getAdvocate(id)));

// The response shape of suspend/reinstate isn't documented, so reload the profile afterwards.
export const suspendAdvocate = apiThunk('advocates/suspend', async ({ id, reason }) => {
  await adminApi.suspendAdvocate(id, reason);
  return normalizeAdvocate(await adminApi.getAdvocate(id));
});

export const reinstateAdvocate = apiThunk('advocates/reinstate', async (id) => {
  await adminApi.reinstateAdvocate(id);
  return normalizeAdvocate(await adminApi.getAdvocate(id));
});

const put = (state, { payload }) => {
  state.byId[payload.id] = { data: payload, status: 'succeeded', error: null };
};

const advocatesSlice = createSlice({
  name: 'advocates',
  initialState: { byId: {} },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdvocate.pending, (state, { meta }) => {
        state.byId[meta.arg] = { data: state.byId[meta.arg]?.data ?? null, status: 'loading', error: null };
      })
      .addCase(fetchAdvocate.fulfilled, (state, action) => {
        // Key by the requested id too, in case the API returns a different id format.
        put(state, action);
        state.byId[action.meta.arg] = state.byId[action.payload.id];
      })
      .addCase(fetchAdvocate.rejected, (state, { meta, payload }) => {
        state.byId[meta.arg] = { data: null, status: 'failed', error: payload };
      })
      .addCase(suspendAdvocate.fulfilled, (state, action) => {
        put(state, action);
        state.byId[action.meta.arg.id] = state.byId[action.payload.id];
      })
      .addCase(reinstateAdvocate.fulfilled, (state, action) => {
        put(state, action);
        state.byId[action.meta.arg] = state.byId[action.payload.id];
      });
  },
});

export default advocatesSlice.reducer;
