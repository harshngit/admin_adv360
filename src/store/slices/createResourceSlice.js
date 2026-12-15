import { createSlice } from '@reduxjs/toolkit';

/**
 * Builds a reusable CRUD slice for any list page (advocates, courts, SOS ...).
 * Each slice keeps its own items plus the table query (search, filters, sort, pagination)
 * and the selected row ids, so every page remembers where you were.
 */
export function createResourceSlice(name, initialItems = []) {
  const initialQuery = {
    search: '',
    filters: {},
    sort: { key: null, dir: 'asc' },
    page: 1,
    pageSize: 10,
  };

  return createSlice({
    name,
    initialState: { items: initialItems, query: initialQuery, selected: [] },
    reducers: {
      setItems(state, { payload }) {
        state.items = payload;
      },
      addItem(state, { payload }) {
        state.items.unshift(payload);
      },
      updateItem(state, { payload }) {
        const idx = state.items.findIndex((x) => x.id === payload.id);
        if (idx !== -1) state.items[idx] = { ...state.items[idx], ...payload };
      },
      updateMany(state, { payload: { ids, patch } }) {
        const set = new Set(ids);
        state.items.forEach((item, i) => {
          if (set.has(item.id)) state.items[i] = { ...item, ...patch };
        });
      },
      removeItems(state, { payload }) {
        const set = new Set(payload);
        state.items = state.items.filter((x) => !set.has(x.id));
        state.selected = state.selected.filter((id) => !set.has(id));
      },
      setSearch(state, { payload }) {
        state.query.search = payload;
        state.query.page = 1;
      },
      setFilter(state, { payload: { key, value } }) {
        if (value) state.query.filters[key] = value;
        else delete state.query.filters[key];
        state.query.page = 1;
      },
      clearFilters(state) {
        state.query.filters = {};
        state.query.search = '';
        state.query.page = 1;
      },
      setSort(state, { payload: key }) {
        const s = state.query.sort;
        if (s.key === key) {
          if (s.dir === 'asc') s.dir = 'desc';
          else {
            s.key = null;
            s.dir = 'asc';
          }
        } else {
          s.key = key;
          s.dir = 'asc';
        }
      },
      setPage(state, { payload }) {
        state.query.page = payload;
      },
      setPageSize(state, { payload }) {
        state.query.pageSize = payload;
        state.query.page = 1;
      },
      toggleSelect(state, { payload: id }) {
        const i = state.selected.indexOf(id);
        if (i === -1) state.selected.push(id);
        else state.selected.splice(i, 1);
      },
      setSelected(state, { payload }) {
        state.selected = payload;
      },
    },
  });
}
