import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/*
 * Limitation rules. New and imported rules are drafts; the app only uses approved, active rules.
 * Changing the period / start event / copy-time on an approved rule sends it back to draft.
 * Approve is super only.
 */

export const createLimitationRule = apiThunk('limitationRules/create', (body) => adminApi.createLimitationRule(body));
export const updateLimitationRule = apiThunk('limitationRules/update', ({ id, patch }) => adminApi.updateLimitationRule(id, patch));
export const approveLimitationRule = apiThunk('limitationRules/approve', (id) => adminApi.approveLimitationRule(id));
export const importLimitationRules = apiThunk('limitationRules/import', ({ csv, apply }) => adminApi.importLimitationRules(csv, apply));

const list = createListSlice('limitationRules', adminApi.listLimitationRules, {
  extraReducers: (builder) => {
    builder
      .addCase(createLimitationRule.fulfilled, (state, { payload }) => {
        const want = state.params.status;
        if (!want || want === payload.status) state.items.unshift(payload);
      })
      .addCase(updateLimitationRule.fulfilled, (state, { payload }) => replaceOrDrop(state, payload))
      .addCase(approveLimitationRule.fulfilled, (state, { payload }) => replaceOrDrop(state, payload));
  },
});

export const { fetchList: fetchLimitationRules, fetchMore: fetchMoreLimitationRules } = list;
export default list.reducer;
