import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, RotateCw, Send } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import FormField from '../components/ui/FormField';
import Tabs from '../components/ui/Tabs';
import {
  fetchMoreNotifications, fetchNotifications, fetchUnreadCount, markNotificationsRead, sendTestNotification,
} from '../store/slices/notificationsSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import { notificationLink } from '../services/normalize';
import { compact } from '../utils/hooks';
import { cn, formatDateTime } from '../utils/helpers';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Super only: send a test push to one app user and show what happened to each device. */
function TestPushDialog({ onClose }) {
  const dispatch = useDispatch();
  const [userId, setUserId] = useState('');
  const [err, setErr] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const send = async (e) => {
    e.preventDefault();
    if (!UUID_RE.test(userId.trim())) {
      setErr('Paste the user ID (from App users → details).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setResult(await dispatch(sendTestNotification(userId.trim())).unwrap());
    } catch (ex) {
      setError(ex.status === 404 ? { message: 'No active app user has that ID.' } : ex);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Send a test notification"
      subtitle="Writes a 'Test notification' in the user's app and pushes it to each signed-in device."
      footer={
        result ? <Button onClick={onClose}>Done</Button> : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" form="test-push-form" icon={busy ? undefined : Send} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Send test
            </Button>
          </>
        )
      }
    >
      {result ? (
        <div className="space-y-3 text-sm">
          <p className="text-ink-2">
            Provider: <span className="font-medium text-ink">{result.provider === 'fcm' ? 'Firebase (really sent)' : 'Log only (recorded, not sent)'}</span>
          </p>
          {result.deliveries?.length ? (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {result.deliveries.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="font-mono text-xs text-ink-3">…{d.target || 'device'}</span>
                  <span className={cn('text-xs font-medium', d.status === 'sent' ? 'text-green' : d.status === 'failed' ? 'text-oxblood' : 'text-ink-3')}>
                    {d.status}{d.error ? `: ${d.error}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-3">The user has no signed-in devices, so only the in-app notification was written.</p>
          )}
        </div>
      ) : (
        <form id="test-push-form" onSubmit={send} noValidate className="space-y-4">
          <ErrorState error={error} />
          <FormField
            field={{ key: 'userId', label: 'App user ID', required: true, placeholder: '00000000-0000-0000-0000-000000000000', hint: 'Find it in App users → open a user → User ID.' }}
            value={userId}
            error={err}
            onChange={(v) => {
              setUserId(v);
              setErr(null);
            }}
          />
        </form>
      )}
    </Modal>
  );
}

export default function Notifications() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isSuper = useSelector(selectIsSuper);
  const { items, nextCursor, status, moreStatus, error, params, unread } = useSelector((s) => s.notifications);
  const [tab, setTab] = useState(params.unread === 'true' ? 'unread' : 'all');
  const [testing, setTesting] = useState(false);

  const query = useMemo(() => compact({ unread: tab === 'unread' ? 'true' : '', limit: 30 }), [tab]);
  const load = () => {
    dispatch(fetchNotifications(query));
    dispatch(fetchUnreadCount());
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const open = (n) => {
    if (!n.readAt) dispatch(markNotificationsRead([n.id]));
    const to = notificationLink(n);
    if (to) navigate(to);
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Things that need an admin: new and overdue verifications, reports, court requests, SOS issues."
        actions={
          <>
            {isSuper && <Button variant="secondary" icon={Send} onClick={() => setTesting(true)}>Test push</Button>}
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>
            <Button icon={CheckCheck} disabled={!unread} onClick={() => dispatch(markNotificationsRead('all'))}>Mark all read</Button>
          </>
        }
      />
      <Panel>
        <Tabs tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', count: unread }]} value={tab} onChange={setTab} />
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="m-4" />
        <ul className="divide-y divide-line">
          {status === 'loading' && !items.length && <li className="px-5 py-10 text-center text-sm text-ink-3">Loading…</li>}
          {status === 'succeeded' && !items.length && (
            <li className="flex flex-col items-center gap-2 px-5 py-14 text-sm text-ink-3">
              <Bell className="h-8 w-8" strokeWidth={1.5} /> {tab === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
            </li>
          )}
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => open(n)} className="flex w-full items-start gap-3 px-5 py-3.5 text-left transition hover:bg-surface-sunk/60">
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-navy')} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm', n.readAt ? 'text-ink-2' : 'font-semibold text-ink')}>{n.title}</span>
                  {n.body && <span className="block truncate text-sm text-ink-3">{n.body}</span>}
                </span>
                <span className="shrink-0 text-xs text-ink-3">{formatDateTime(n.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreNotifications())} noun="notifications" />
      </Panel>
      {testing && <TestPushDialog onClose={() => setTesting(false)} />}
    </div>
  );
}
