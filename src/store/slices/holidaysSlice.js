import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeHoliday } from '../../services/normalize';

/* Endpoints 24–27: court holidays and vacations. fetchList needs { from, to } (max 366 days). */

export const createHoliday = apiThunk('courtHolidays/create', async (body) =>
  normalizeHoliday(await adminApi.createHoliday(body)),
);

export const deleteHoliday = apiThunk('courtHolidays/delete', async (id) => {
  await adminApi.deleteHoliday(id);
  return id;
});

export const importHolidays = apiThunk('courtHolidays/import', ({ csv, apply }) => adminApi.importHolidays(csv, apply));

const byDate = (a, b) => String(a.date).localeCompare(String(b.date));

const list = createListSlice('courtHolidays', adminApi.listHolidays, {
  normalize: normalizeHoliday,
  extraReducers: (builder) => {
    builder
      .addCase(createHoliday.fulfilled, (state, { payload }) => {
        const { from, to } = state.params;
        if (!from || (payload.date >= from && payload.date <= to)) {
          state.items.push(payload);
          state.items.sort(byDate);
        }
      })
      .addCase(deleteHoliday.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((h) => h.id !== payload);
      });
  },
});

export const { fetchList: fetchHolidays } = list;
export default list.reducer;
