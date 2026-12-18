import { apiThunk } from '../apiThunk';
import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';

/* The bell: the signed-in admin's own notifications (newest first) and the unread badge. */

export const fetchUnreadCount = apiThunk('notifications/unreadCount', async () => {
  const res = await adminApi.unreadNotificationCount();
  return res?.count ?? 0;
});

/** ids: string[] (1–100) or 'all'. */
export const markNotificationsRead = apiThunk('notifications/markRead', async (ids) => {
  const res = await adminApi.markNotificationsRead(ids === 'all' ? { all: true } : { ids });
  return { ids, updated: res?.updated ?? 0 };
});

/** Super only: a test push to one app user. Not stored. */
export const sendTestNotification = apiThunk('notifications/test', (userId) => adminApi.testNotification(userId));

const list = createListSlice('notifications', adminApi.listNotifications, {
  extraState: { unread: 0 },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUnreadCount.fulfilled, (state, { payload }) => {
        state.unread = payload;
      })
      .addCase(markNotificationsRead.fulfilled, (state, { payload }) => {
        const now = new Date().toISOString();
        const all = payload.ids === 'all';
        let marked = 0;
        state.items.forEach((n) => {
          if (!n.readAt && (all || payload.ids.includes(n.id))) {
            n.readAt = now;
            marked += 1;
          }
        });
        state.unread = all ? 0 : Math.max(0, state.unread - Math.max(marked, payload.updated));
      });
  },
});

export const { fetchList: fetchNotifications, fetchMore: fetchMoreNotifications } = list;
export default list.reducer;
