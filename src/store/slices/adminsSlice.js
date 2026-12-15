import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeAdmin } from '../../services/normalize';

/* Endpoints 16–18: admin accounts (super only). */

/**
 * Resolves with { admin, temporaryPassword }. The password is shown once by the page and
 * deliberately never stored in Redux state.
 */
export const createAdmin = apiThunk('admins/create', async (body) => {
  const res = await adminApi.createAdmin(body);
  return { admin: normalizeAdmin(res?.admin ?? res), temporaryPassword: res?.temporaryPassword };
});

export const disableAdmin = apiThunk('admins/disable', async (id) => {
  await adminApi.disableAdmin(id);
  return id;
});

/** PATCH /admins/{id}: replaces the roles (1–3). 409 LAST_SUPER_ADMIN if it would leave no active super. */
export const updateAdminRoles = apiThunk('admins/updateRoles', async ({ id, roles }) =>
  normalizeAdmin(await adminApi.updateAdminRoles(id, roles)),
);

const list = createListSlice('admins', adminApi.listAdmins, {
  normalize: normalizeAdmin,
  extraReducers: (builder) => {
    builder
      .addCase(createAdmin.fulfilled, (state, { payload }) => {
        state.items.unshift(payload.admin);
      })
      .addCase(updateAdminRoles.fulfilled, (state, { payload }) => {
        const i = state.items.findIndex((x) => x.id === payload.id);
        if (i !== -1) state.items[i] = payload;
      })
      .addCase(disableAdmin.fulfilled, (state, { payload }) => {
        const a = state.items.find((x) => x.id === payload);
        if (a) a.status = 'Disabled';
      });
  },
});

export const { fetchList: fetchAdmins, fetchMore: fetchMoreAdmins } = list;
export default list.reducer;
