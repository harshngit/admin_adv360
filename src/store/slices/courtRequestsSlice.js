import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* Users asking for a court that isn't listed. status: pending (default) | approved | merged | rejected | all */

/** Creates the court from the request. kind required; other court fields override what the user wrote. */
export const approveCourtRequest = apiThunk('courtRequests/approve', ({ id, body }) => adminApi.approveCourtRequest(id, body));
/** The court already exists: point the user at it. */
export const mergeCourtRequest = apiThunk('courtRequests/merge', ({ id, courtId }) => adminApi.mergeCourtRequest(id, courtId));
/** The reason is shown to the user. */
export const rejectCourtRequest = apiThunk('courtRequests/reject', ({ id, reason }) => adminApi.rejectCourtRequest(id, reason));

const decided = (state, { payload }) => replaceOrDrop(state, payload);

const list = createListSlice('courtRequests', adminApi.listCourtRequests, {
  extraReducers: (builder) => {
    builder
      .addCase(approveCourtRequest.fulfilled, decided)
      .addCase(mergeCourtRequest.fulfilled, decided)
      .addCase(rejectCourtRequest.fulfilled, decided);
  },
});

export const { fetchList: fetchCourtRequests, fetchMore: fetchMoreCourtRequests } = list;
export default list.reducer;
