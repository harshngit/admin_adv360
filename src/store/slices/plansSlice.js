import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizePlan } from '../../config/plans';
import { toList } from '../../services/normalize';

/*
 * Subscription plans (super only). The list is one audience at a time, in display order.
 * Archiving can't be undone; the Free plan of each audience can't be archived or hidden.
 */

export const createPlan = apiThunk('plans/create', async (body) => normalizePlan(await adminApi.createPlan(body)));
export const updatePlan = apiThunk('plans/update', async ({ id, patch }) => normalizePlan(await adminApi.updatePlan(id, patch)));
export const archivePlan = apiThunk('plans/archive', async (id) => normalizePlan(await adminApi.archivePlan(id)));
export const reorderPlans = apiThunk('plans/reorder', async (ids) => toList(await adminApi.reorderPlans(ids)).items.map(normalizePlan));

const inView = (plan, params) =>
  (!params.audience || plan.audience === params.audience) && (params.includeArchived === true || !plan.archivedAt);
const bySortOrder = (a, b) => Boolean(a.archivedAt) - Boolean(b.archivedAt) || a.sortOrder - b.sortOrder;

const list = createListSlice('plans', adminApi.listPlans, {
  normalize: normalizePlan,
  extraReducers: (builder) => {
    builder
      .addCase(createPlan.fulfilled, (state, { payload }) => {
        if (inView(payload, state.params)) state.items = [...state.items, payload].sort(bySortOrder);
      })
      .addCase(updatePlan.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, inView))
      .addCase(archivePlan.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, inView))
      .addCase(reorderPlans.fulfilled, (state, { payload }) => {
        const order = Object.fromEntries(payload.map((p) => [p.id, p.sortOrder]));
        state.items.forEach((p) => {
          if (order[p.id] !== undefined) p.sortOrder = order[p.id];
        });
        state.items.sort(bySortOrder);
      });
  },
});

export const { fetchList: fetchPlans } = list;
export default list.reducer;
