import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* Careers job listings moderation. status: pending_review (default, oldest first) | live | rejected | closed */

export const fetchCareerJob = apiThunk('careerJobs/fetchOne', (id) => adminApi.getCareerJob(id)); // audited (job.view)
export const approveCareerJob = apiThunk('careerJobs/approve', (id) => adminApi.approveCareerJob(id));
/** reason 10–300, shown to the poster. They can edit and resubmit. */
export const rejectCareerJob = apiThunk('careerJobs/reject', ({ id, reason }) => adminApi.rejectCareerJob(id, reason));
/** reason 10–300, shown to the poster. Taken down for good; closes its open reports. */
export const removeCareerJob = apiThunk('careerJobs/remove', ({ id, reason }) => adminApi.removeCareerJob(id, reason));

const decided = (state, { payload }) => replaceOrDrop(state, payload);

const list = createListSlice('careerJobs', adminApi.listCareerJobs, {
  extraReducers: (builder) => {
    builder
      .addCase(fetchCareerJob.fulfilled, (state, { payload }) => {
        const i = state.items.findIndex((j) => j.id === payload.id);
        if (i !== -1) state.items[i] = payload;
      })
      .addCase(approveCareerJob.fulfilled, decided)
      .addCase(rejectCareerJob.fulfilled, decided)
      .addCase(removeCareerJob.fulfilled, decided);
  },
});

export const { fetchList: fetchCareerJobs, fetchMore: fetchMoreCareerJobs } = list;
export default list.reducer;
