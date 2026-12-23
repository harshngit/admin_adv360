import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeCoupon } from '../../config/coupons';

/*
 * Discount coupons (super only). Filtered and paged by the server:
 * params { active, assigned, assignedTo, q, sort, limit }.
 */

export const createCoupon = apiThunk('coupons/create', async (body) => normalizeCoupon(await adminApi.createCoupon(body)));
export const updateCoupon = apiThunk('coupons/update', async ({ id, patch }) => normalizeCoupon(await adminApi.updateCoupon(id, patch)));

/** Whether a coupon still belongs in the list after an edit (e.g. turned off while viewing "On"). */
const matches = (c, p) =>
  (p.active === undefined || String(c.isActive) === String(p.active)) &&
  (p.assigned === undefined || String(Boolean(c.assignedTo)) === String(p.assigned)) &&
  (!p.assignedTo || c.assignedTo?.id === p.assignedTo);

const list = createListSlice('coupons', adminApi.listCoupons, {
  normalize: normalizeCoupon,
  extraReducers: (builder) => {
    // A new coupon's place depends on the filters and sort, so the page reloads the list after creating.
    builder.addCase(updateCoupon.fulfilled, (state, { payload }) => replaceOrDrop(state, payload, matches));
  },
});

export const { fetchList: fetchCoupons, fetchMore: fetchMoreCoupons } = list;
export default list.reducer;
