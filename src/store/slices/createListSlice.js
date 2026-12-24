import { createSlice } from '@reduxjs/toolkit';
import { apiThunk } from '../apiThunk';
import { toList } from '../../services/normalize';

const statusMatches = (item, params) => !params?.status || params.status === 'all' || item.status === params.status;

/**
 * After an action returns the updated item: replace it in the list, or drop it when it no longer
 * matches the list's filter (e.g. an approved request leaves the "pending" tab).
 * Pages should send the status filter explicitly so this can tell. `matches` overrides the check.
 */
export function replaceOrDrop(state, item, matches = statusMatches) {
  const i = state.items.findIndex((x) => x.id === item.id);
  if (i === -1) return;
  if (matches(item, state.params)) state.items[i] = { ...state.items[i], ...item };
  else state.items.splice(i, 1);
}

/**
 * A server-backed list with cursor pagination ({ items, nextCursor }).
 *   fetchList(params)  replaces the list using new filters
 *   fetchMore()        appends the next page with the same filters
 * Feature slices add their own thunks through `extraReducers(builder)`.
 * keep: { stateKey: (response) => value } stores extra parts of the first page's response (e.g. a summary).
 */
export function createListSlice(name, fetcher, { normalize = (x) => x, extraState, extraReducers, reducers, keep = {} } = {}) {
  const fetchList = apiThunk(`${name}/fetchList`, async (params = {}) => {
    const res = await fetcher(params);
    const { items, nextCursor } = toList(res);
    const kept = Object.fromEntries(Object.entries(keep).map(([k, pick]) => [k, pick(res)]));
    return { items: items.map(normalize), nextCursor, kept };
  });

  const fetchMore = apiThunk(
    `${name}/fetchMore`,
    async (_, { getState }) => {
      const { params, nextCursor } = getState()[name];
      const res = toList(await fetcher({ ...params, cursor: nextCursor }));
      return { items: res.items.map(normalize), nextCursor: res.nextCursor };
    },
    {
      condition: (_, { getState }) => {
        const s = getState()[name];
        return Boolean(s.nextCursor) && s.status !== 'loading' && s.moreStatus !== 'loading';
      },
    },
  );

  const slice = createSlice({
    name,
    initialState: {
      items: [],
      nextCursor: null,
      params: {},
      status: 'idle', // idle | loading | succeeded | failed
      moreStatus: 'idle',
      error: null,
      requestId: null,
      ...extraState,
    },
    reducers: {
      upsert(state, { payload }) {
        const i = state.items.findIndex((x) => x.id === payload.id);
        if (i === -1) state.items.unshift(payload);
        else state.items[i] = { ...state.items[i], ...payload };
      },
      remove(state, { payload: id }) {
        state.items = state.items.filter((x) => x.id !== id);
      },
      ...reducers,
    },
    extraReducers: (builder) => {
      builder
        .addCase(fetchList.pending, (state, { meta }) => {
          state.status = 'loading';
          state.error = null;
          state.params = meta.arg || {};
          state.requestId = meta.requestId;
        })
        .addCase(fetchList.fulfilled, (state, { payload, meta }) => {
          if (meta.requestId !== state.requestId) return; // a newer filter won
          state.status = 'succeeded';
          state.items = payload.items;
          state.nextCursor = payload.nextCursor;
          Object.assign(state, payload.kept);
        })
        .addCase(fetchList.rejected, (state, { payload, meta, error }) => {
          if (meta.requestId !== state.requestId) return;
          state.status = 'failed';
          state.error = payload || { message: error.message };
        })
        .addCase(fetchMore.pending, (state) => {
          state.moreStatus = 'loading';
        })
        .addCase(fetchMore.fulfilled, (state, { payload }) => {
          state.moreStatus = 'idle';
          const seen = new Set(state.items.map((x) => x.id));
          state.items.push(...payload.items.filter((x) => !seen.has(x.id)));
          state.nextCursor = payload.nextCursor;
        })
        .addCase(fetchMore.rejected, (state, { payload }) => {
          state.moreStatus = 'failed';
          state.error = payload;
        });
      extraReducers?.(builder);
    },
  });

  return { slice, reducer: slice.reducer, actions: slice.actions, fetchList, fetchMore };
}
