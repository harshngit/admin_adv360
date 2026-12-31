import { apiThunk } from '../apiThunk';
import { createListSlice, replaceOrDrop } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* Website contact messages (moderator, super): paged list, newest first. The detail is loaded in the pop-up. */

export const updateContact = apiThunk('contacts/update', ({ id, patch }) => adminApi.updateContactSubmission(id, patch));

const list = createListSlice('contacts', adminApi.listContactSubmissions, {
  extraReducers: (builder) => {
    // The detail answer has no messagePreview: keep the list's one. Drops it from a status tab it no longer fits.
    builder.addCase(updateContact.fulfilled, (state, { payload }) => {
      const { message, consentAt, internalNote, userAgent, handledBy, handledAt, ...row } = payload;
      replaceOrDrop(state, row);
    });
  },
});

export const { fetchList: fetchContacts, fetchMore: fetchMoreContacts } = list;
export default list.reducer;
