import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Eye, Layers, Loader2, RotateCcw, RotateCw, Search, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { DetailList, ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import { Avatar } from '../components/ui/PersonCell';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import { inputClass } from '../components/ui/FormField';
import SosControls from '../components/SosControls';
import UserSubscriptions from '../components/UserSubscriptions';
import { bulkDeleteUsers, deleteUser, fetchMoreUsers, fetchUsers, restoreUser } from '../store/slices/usersSlice';
import { addToast } from '../store/slices/uiSlice';
import { selectRoles } from '../store/slices/authSlice';
import { canAccess } from '../config/resources';
import { ADVOCATE_STATUS, councilName, humanize } from '../services/normalize';
import { compact, useDebounced } from '../utils/hooks';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

const ROLE_TABS = [
  { value: '', label: 'All users' },
  { value: 'client', label: 'Clients' },
  { value: 'advocate', label: 'Advocates' },
];
const ACCOUNT_TONE = { active: 'green', suspended: 'red', deleted: 'slate' };
const ADV_TONE = { verified: 'brass', pending: 'amber', rejected: 'red', suspended: 'red', not_started: 'slate' };

/** "3 days ago" style, for last-seen. */
function ago(value) {
  if (!value) return null;
  const mins = (Date.now() - new Date(value).getTime()) / 60000;
  if (Number.isNaN(mins)) return null;
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${Math.round(mins)} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  if (mins < 43200) return `${Math.round(mins / 1440)} days ago`;
  return formatDate(value);
}

const DELETE_ERRORS = {
  USER_ALREADY_DELETED: 'This account is already deleted. Refresh the list to see its current state.',
};
const RESTORE_ERRORS = {
  USER_NOT_DELETED: 'This account is not deleted, so there is nothing to restore. Refresh the list.',
  RESTORE_WINDOW_PASSED: 'The 30-day restore window has passed, so this account can no longer be restored.',
};

const SKIP_REASON = {
  not_found: 'Not found',
  already_deleted: 'Already deleted',
};

/**
 * Deletes one account (DELETE /users/{id}) or several (POST /users/bulk-delete).
 * No reason is needed. For bulk deletes it then shows what happened to each account.
 */
function DeleteUsersDialog({ users, onClose, onDone }) {
  const dispatch = useDispatch();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // bulk result { deleted, skipped, results }
  const single = users.length === 1 ? users[0] : null;
  const advocates = users.filter((u) => u.role === 'advocate').length;
  const nameOf = Object.fromEntries(users.map((u) => [u.id, u.name]));

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      if (single) {
        const res = await dispatch(deleteUser(single.id)).unwrap();
        dispatch(
          addToast({
            message: `${single.name}'s account deleted${res.restorableUntil ? `. Restorable until ${formatDate(res.restorableUntil)}` : ''}`,
            tone: 'info',
          }),
        );
        onDone?.();
        onClose();
      } else {
        const res = await dispatch(bulkDeleteUsers(users.map((u) => u.id))).unwrap();
        onDone?.();
        if (!res.skipped) {
          dispatch(addToast({ message: `${res.deleted} accounts deleted. Each can be restored for 30 days.`, tone: 'info' }));
          onClose();
        } else setResult(res); // show which ones were skipped
      }
    } catch (err) {
      setError(DELETE_ERRORS[err.code] ? { message: DELETE_ERRORS[err.code] } : err);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const skipped = result.results.filter((r) => r.result !== 'deleted');
    return (
      <Modal open onClose={onClose} title="Bulk delete finished" footer={<Button onClick={onClose}>Done</Button>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-surface-sunk px-3 py-2.5">
              <p className="text-xs text-ink-3">Deleted</p>
              <p className="text-lg font-semibold text-ink">{result.deleted}</p>
            </div>
            <div className="rounded-xl bg-surface-sunk px-3 py-2.5">
              <p className="text-xs text-ink-3">Skipped</p>
              <p className="text-lg font-semibold text-amber">{result.skipped}</p>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium tracking-wide text-ink-3 uppercase">Skipped accounts</p>
            <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {skipped.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="truncate text-ink">{nameOf[r.id] || <span className="font-mono text-xs">{r.id}</span>}</span>
                  <Badge tone="amber" dot={false}>{SKIP_REASON[r.result] || humanize(r.result)}</Badge>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-ink-3">The deleted accounts can each be restored for 30 days.</p>
        </div>
      </Modal>
    );
  }

  const preview = users.slice(0, 5);
  return (
    <Modal
      open
      onClose={onClose}
      title={single ? `Delete ${single.name}'s account?` : `Delete ${users.length} accounts?`}
      subtitle={single ? [humanize(single.role), single.email || single.phone].filter(Boolean).join(' · ') : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {single ? 'Delete account' : `Delete ${users.length} accounts`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ErrorState error={error} />
        <ul className="space-y-1.5 rounded-xl bg-oxblood-soft px-4 py-3 text-sm text-ink-2">
          <li>• {single ? 'They are' : 'Each user is'} signed out everywhere straight away, and can't sign in again.</li>
          {(single ? single.role === 'advocate' : advocates > 0) && (
            <li>• {single ? 'Their Digital ID is revoked.' : `Digital IDs are revoked (${advocates} advocate${advocates === 1 ? '' : 's'}).`}</li>
          )}
          <li>
            • Data is <span className="font-semibold text-oxblood">erased after 30 days</span>. Until then{' '}
            {single ? 'you can restore the account' : 'each account can be restored on its own'}.
          </li>
        </ul>
        {single?.deletionRequested && (
          <p className="text-sm text-ink-3">They asked to delete their account on {formatDate(single.deletionRequestedAt)}.</p>
        )}
        {!single && (
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {preview.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="truncate text-ink">{u.name}</span>
                <span className="shrink-0 text-xs text-ink-3">{humanize(u.role)}</span>
              </li>
            ))}
            {users.length > preview.length && (
              <li className="px-3 py-2 text-xs text-ink-3">and {users.length - preview.length} more</li>
            )}
          </ul>
        )}
        <p className="text-xs text-ink-3">Recorded in the audit log.</p>
      </div>
    </Modal>
  );
}

function RestoreUserDialog({ user, onClose }) {
  const dispatch = useDispatch();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const restore = async () => {
    setBusy(true);
    setError(null);
    try {
      await dispatch(restoreUser(user.id)).unwrap();
      dispatch(addToast({ message: `${user.name}'s account restored` }));
      onClose();
    } catch (err) {
      setError(RESTORE_ERRORS[err.code] ? { message: RESTORE_ERRORS[err.code] } : err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Restore ${user.name}'s account?`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={restore} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Restore account
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <ErrorState error={error} />
        <p className="text-sm leading-6 text-ink-2">
          They will be able to sign in again
          {user.role === 'advocate' && user.advocate?.status === 'verified' ? ', and they get the same Digital ID back' : ''}.
        </p>
      </div>
    </Modal>
  );
}

export default function Users() {
  const dispatch = useDispatch();
  const roles = useSelector(selectRoles);
  const canSeeAdvocate = canAccess(roles, ['Verifier']);
  const canSos = canAccess(roles, ['Moderator']); // SOS controls: moderator, super
  const isSuper = canAccess(roles, []); // plans & payments: super only
  const [plansOf, setPlansOf] = useState(null); // { id, name } for the "their plans" pop-up
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.users);
  const [role, setRole] = useState(params.role || '');
  const [q, setQ] = useState(params.q || '');
  const [accountStatus, setAccountStatus] = useState(params.status || '');
  const [advStatus, setAdvStatus] = useState(params.advocateStatus || '');
  const [deletion, setDeletion] = useState(params.deletionRequested || '');
  // Track the open user by id so the details view reflects delete/restore results immediately.
  const [openId, setOpenId] = useState(null);
  const open = openId ? items.find((u) => u.id === openId) ?? null : null;
  const setOpen = (u) => setOpenId(u?.id ?? null);
  const [deleting, setDeleting] = useState(null); // array of users to delete (one or many)
  const [selected, setSelected] = useState([]);
  const [restoring, setRestoring] = useState(null);
  const dq = useDebounced(q.trim(), 450); // every list call is audited, so wait for typing to settle

  const query = useMemo(
    () =>
      compact({
        role,
        q: dq,
        status: accountStatus,
        advocateStatus: role === 'client' ? '' : advStatus,
        deletionRequested: deletion,
        limit: 25,
      }),
    [role, dq, accountStatus, advStatus, deletion],
  );
  const load = () => dispatch(fetchUsers(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
    setSelected([]); // a new filter means a different list; don't carry hidden selections over
  }, [dispatch, query]);

  // Bulk selection. Already-deleted accounts can't be selected: there is nothing to delete.
  const selectable = items.filter((u) => !u.deleted);
  const toggleOne = (id) => {
    if (!selectable.some((u) => u.id === id)) return;
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const toggleAll = (checked) => setSelected(checked ? selectable.map((u) => u.id) : []);
  const selectedUsers = items.filter((u) => selected.includes(u.id));

  const anyFilter = q || accountStatus || advStatus || deletion;
  const clear = () => {
    setQ('');
    setAccountStatus('');
    setAdvStatus('');
    setDeletion('');
  };

  const columns = [
    // Kept to the essentials so the table fits without sideways scrolling; city, IDs etc. are in the details view.
    {
      key: 'name',
      label: 'User',
      render: (r) => (
        <div className="flex max-w-[17rem] items-center gap-3">
          <Avatar name={r.name} />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{r.name}</p>
            <p className="truncate text-xs text-ink-3">{[r.email, r.phone].filter(Boolean).join(' · ') || '—'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Type',
      render: (r) =>
        r.advocate ? (
          <div>
            <span className="flex items-center gap-1.5">
              <span className="text-ink">Advocate</span>
              <Badge tone={ADV_TONE[r.advocate.status] || 'slate'} dot={false}>
                {ADVOCATE_STATUS[r.advocate.status] || humanize(r.advocate.status)}
              </Badge>
            </span>
            {(r.advocate.enrolmentNo || r.advocate.stateBarCouncil) && (
              <p className="mt-0.5 font-mono text-xs text-ink-3">
                {[r.advocate.enrolmentNo, r.advocate.stateBarCouncil].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        ) : (
          <span className="text-ink">{humanize(r.role)}</span>
        ),
    },
    { key: 'lastSeenAt', label: 'Last active', render: (r) => <span title={formatDateTime(r.lastSeenAt)}>{ago(r.lastSeenAt) || <span className="text-ink-4">Never</span>}</span> },
    { key: 'createdAt', label: 'Joined', hideBelow: '2xl', render: (r) => formatDate(r.createdAt) },
    {
      key: 'status',
      label: 'Account',
      render: (r) => (
        <div>
          <Badge tone={ACCOUNT_TONE[r.status] || 'slate'}>{humanize(r.status)}</Badge>
          {r.deleted ? (
            <p className="mt-1 text-xs text-ink-3">
              {r.canRestore ? `Restorable until ${formatDate(r.restorableUntil)}` : 'Restore window passed'}
            </p>
          ) : (
            r.deletionRequested && <p className="mt-1 text-xs font-medium text-oxblood">Asked to delete</p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="App users"
        subtitle="Clients and advocates on the Advo360 app, newest first. Deleted accounts can be restored for 30 days."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />

      <Panel>
        <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-line px-4 pt-3">
          {ROLE_TABS.map((t) => (
            <button
              key={t.value || 'all'}
              type="button"
              onClick={() => setRole(t.value)}
              className={cn(
                '-mb-px border-b-2 px-3 pb-3 text-sm font-medium whitespace-nowrap transition',
                role === t.value ? 'border-navy text-navy' : 'border-transparent text-ink-3 hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:flex lg:items-center">
          <div className="relative lg:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value.slice(0, 100))}
              placeholder="Name, email, phone or enrolment no."
              className={cn(inputClass, 'pl-9')}
            />
          </div>
          <div className="lg:w-48">
            <Select
              aria-label="Account status"
              value={accountStatus}
              onChange={setAccountStatus}
              emptyLabel="Any account status"
              options={[{ value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }, { value: 'deleted', label: 'Deleted' }]}
            />
          </div>
          {role !== 'client' && (
            <div className="lg:w-44">
              <Select
                aria-label="Verification"
                value={advStatus}
                onChange={setAdvStatus}
                emptyLabel="Any verification"
                options={Object.entries(ADVOCATE_STATUS).map(([value, label]) => ({ value, label }))}
              />
            </div>
          )}
          <div className="lg:w-52">
            <Select
              aria-label="Deletion requested"
              value={deletion}
              onChange={setDeletion}
              emptyLabel="Deletion: any"
              options={[{ value: 'true', label: 'Asked to delete account' }, { value: 'false', label: 'Not asked to delete' }]}
            />
          </div>
          {anyFilter && <Button variant="ghost" icon={X} onClick={clear}>Clear</Button>}
        </div>

        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />

        {selected.length > 0 && (
          <div className="mx-4 mb-3 flex animate-fade-in flex-wrap items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm text-white">
            <span className="font-medium">{selected.length} selected</span>
            <span className="mx-1 h-4 w-px bg-white/30" />
            <button
              type="button"
              onClick={() => setDeleting(selectedUsers)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium hover:bg-white/15"
            >
              <Trash2 className="h-4 w-4" /> Delete {selected.length === 1 ? 'account' : `${selected.length} accounts`}
            </button>
            <button type="button" onClick={() => setSelected([])} className="ml-auto rounded-lg px-2.5 py-1 hover:bg-white/15">
              Clear selection
            </button>
          </div>
        )}

        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          selectable
          selected={selected}
          onToggle={toggleOne}
          onToggleAll={toggleAll}
          canSelect={(u) => !u.deleted}
          onRowClick={setOpen}
          rowMenu={(r) => [
            { label: 'View details', icon: Eye, onClick: () => setOpen(r) },
            isSuper && { label: 'Plans & payments', icon: Layers, onClick: () => setPlansOf({ id: r.id, name: r.name }) },
            { divider: true },
            r.deleted
              ? { label: r.canRestore ? 'Restore account' : 'Restore window passed', icon: RotateCcw, tone: 'success', disabled: !r.canRestore, onClick: () => setRestoring(r) }
              : { label: 'Delete account', icon: Trash2, tone: 'danger', onClick: () => setDeleting([r]) },
          ].filter(Boolean)}
          emptyText={anyFilter || role ? 'No users match these filters' : 'No users yet'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreUsers())} noun="users" />
      </Panel>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-3">
        <ShieldCheck className="h-3.5 w-3.5" /> Viewing this list is recorded in the audit log, as required for access to user data.
      </p>

      <Modal
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        title={open?.name}
        subtitle={open && `${humanize(open.role)} · joined ${formatDate(open.createdAt)}`}
        size="lg"
        footer={
          open && (
            <>
              {open.deleted ? (
                open.canRestore && (
                  <Button variant="secondary" icon={RotateCcw} onClick={() => setRestoring(open)}>Restore account</Button>
                )
              ) : (
                <Button variant="ghost" icon={Trash2} className="mr-auto text-oxblood hover:bg-oxblood-soft hover:text-oxblood" onClick={() => setDeleting([open])}>
                  Delete account
                </Button>
              )}
              {open.role === 'advocate' && canSeeAdvocate && (
                <Link to={`/advocates/${encodeURIComponent(open.id)}`}>
                  <Button variant="secondary" icon={UserRound}>Advocate profile</Button>
                </Link>
              )}
            </>
          )
        }
      >
        {open && (
          <div className="space-y-5">
            {open.deleted && (
              <p className="flex items-start gap-2 rounded-xl bg-surface-sunk px-3.5 py-3 text-sm text-ink-2">
                <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
                <span>
                  Deleted{open.deletedAt ? ` on ${formatDateTime(open.deletedAt)}` : ''}.{' '}
                  {open.canRestore
                    ? `The data is erased on ${formatDate(open.restorableUntil)}; until then you can restore it.`
                    : 'The 30-day restore window has passed.'}
                </span>
              </p>
            )}
            {open.deletionRequested && !open.deleted && (
              <p className="flex items-start gap-2 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
                <Trash2 className="mt-0.5 h-4 w-4 shrink-0" />
                Asked to delete their account on {formatDateTime(open.deletionRequestedAt)}.
              </p>
            )}
            <DetailList
              items={[
                ['Full name', open.fullName],
                ['Account status', humanize(open.status)],
                ['Email', open.email],
                ['Mobile', open.phone],
                ['City', open.city],
                ['Last active', open.lastSeenAt && formatDateTime(open.lastSeenAt)],
                ['User ID', open.id, { mono: true }],
              ]}
            />
            {open.advocate && (
              <div>
                <h3 className="mb-3 text-xs font-semibold tracking-wider text-ink-3 uppercase">Advocate</h3>
                <DetailList
                  items={[
                    ['Verification', ADVOCATE_STATUS[open.advocate.status] || humanize(open.advocate.status)],
                    ['Verified on', open.advocate.verifiedAt && formatDate(open.advocate.verifiedAt)],
                    ['Enrolment number', open.advocate.enrolmentNo, { mono: true }],
                    ['State Bar Council', open.advocate.stateBarCouncil ? `${councilName(open.advocate.stateBarCouncil)} (${open.advocate.stateBarCouncil})` : null],
                    ['Main court', open.advocate.primaryCourt?.name, { full: true }],
                  ]}
                />
              </div>
            )}
            {canSos && !open.deleted && <SosControls user={open} />}
          </div>
        )}
      </Modal>

      {plansOf && <UserSubscriptions user={plansOf} onClose={() => setPlansOf(null)} />}
      {deleting && (
        <DeleteUsersDialog
          users={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setSelected([]);
            if (deleting.length > 1) load(); // bulk results carry no user objects, so reload for restore dates
          }}
        />
      )}
      {restoring && <RestoreUserDialog user={restoring} onClose={() => setRestoring(null)} />}
    </div>
  );
}
