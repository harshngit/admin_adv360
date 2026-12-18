import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { fetchNotifications, fetchUnreadCount, markNotificationsRead } from '../../store/slices/notificationsSlice';
import { notificationLink } from '../../services/normalize';
import { usePolling } from '../../utils/usePolling';
import { cn, formatDateTime } from '../../utils/helpers';

const POLL_MS = 45000;

/** Bell with unread badge: polls the unread count; opening it loads the latest notifications. */
export default function NotificationBell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { unread, items, status } = useSelector((s) => s.notifications);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  usePolling(() => dispatch(fetchUnreadCount()), POLL_MS);

  useEffect(() => {
    if (!open) return undefined;
    dispatch(fetchNotifications({ limit: 8 }));
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [dispatch, open]);

  const go = (n) => {
    if (!n.readAt) dispatch(markNotificationsRead([n.id]));
    setOpen(false);
    const to = notificationLink(n);
    if (to) navigate(to);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn('relative rounded-lg p-2 text-ink-2 transition hover:bg-surface-sunk hover:text-ink', open && 'bg-surface-sunk text-ink')}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] rounded-full bg-navy px-1 text-center text-[10px] leading-[18px] font-semibold text-white ring-2 ring-paper">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] animate-pop-in rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => dispatch(markNotificationsRead('all'))} className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="scroll-thin max-h-96 overflow-y-auto p-1.5">
            {status === 'loading' && !items.length && (
              <p className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
            )}
            {status !== 'loading' && !items.length && <p className="px-3 py-6 text-center text-sm text-ink-3">You're all caught up.</p>}
            {items.slice(0, 8).map((n) => (
              <button key={n.id} type="button" onClick={() => go(n)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left hover:bg-surface-sunk">
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-navy')} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm', n.readAt ? 'text-ink-2' : 'font-medium text-ink')}>{n.title}</span>
                  {n.body && <span className="block truncate text-xs text-ink-3">{n.body}</span>}
                  <span className="block text-[11px] text-ink-4">{formatDateTime(n.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-navy hover:bg-surface-sunk">
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
