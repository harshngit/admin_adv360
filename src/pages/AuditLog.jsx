import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCw, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { DetailList, ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import { inputClass } from '../components/ui/FormField';
import { fetchAuditLogs, fetchMoreAuditLogs } from '../store/slices/auditSlice';
import { fetchAdmins } from '../store/slices/adminsSlice';
import { compact, useDebounced } from '../utils/hooks';
import { cn, formatDateTime } from '../utils/helpers';

const ACTIONS = [
  'verification.view', 'verification.file_link', 'verification.start_review', 'verification.approve', 'verification.reject', 'advocate.suspend', 'advocate.reinstate',
  'admin.create', 'admin.disable', 'court.create', 'court.update', 'court.import',
  'court_holiday.create', 'court_holiday.delete', 'court_holiday.import',
];
const ACTOR_TONE = { admin: 'blue', user: 'slate', system: 'amber' };
const FILTER_KEYS = ['actorType', 'action', 'targetType', 'targetId', 'actorId'];

/** Link to the record an entry is about, where the console has a page for it. */
function targetLink(type, id) {
  if (!id) return null;
  const enc = encodeURIComponent(id);
  return { verification: `/verifications/${enc}`, advocate: `/advocates/${enc}` }[type] || null;
}

export default function AuditLog() {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, nextCursor, status, moreStatus, error } = useSelector((s) => s.auditLogs);
  // Entries carry only actorId; resolve admin names from the admin list.
  const admins = useSelector((s) => s.admins);
  const adminName = useMemo(() => Object.fromEntries(admins.items.map((a) => [a.id, a.name])), [admins.items]);
  useEffect(() => {
    if (admins.status === 'idle') dispatch(fetchAdmins());
  }, [dispatch, admins.status]);
  const actorLabel = (r) =>
    r.actorType === 'system' ? 'System' : adminName[r.actorId] || (r.actorId ? `${r.actorId.slice(0, 8)}…` : '—');
  const [filters, setFilters] = useState(() =>
    Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || ''])),
  );
  const [open, setOpen] = useState(null);
  const debounced = useDebounced(JSON.stringify(filters));

  const query = useMemo(() => {
    const f = JSON.parse(debounced);
    return compact({ ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])), limit: 50 });
  }, [debounced]);

  const load = () => dispatch(fetchAuditLogs(query));
  useEffect(() => {
    load();
    // Keep filters in the URL so a filtered view can be shared.
    const { limit, ...rest } = query; // eslint-disable-line no-unused-vars
    setSearchParams(rest, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, query]);

  const set = (k) => (e) => setFilters((p) => ({ ...p, [k]: e.target.value }));
  const anyFilter = Object.values(filters).some(Boolean);

  const columns = [
    { key: 'at', label: 'When', render: (r) => <span className="text-ink-2">{formatDateTime(r.at)}</span> },
    {
      key: 'actor',
      label: 'Who',
      render: (r) => (
        <span className="flex items-center gap-2">
          <Badge tone={ACTOR_TONE[r.actorType] || 'slate'} dot={false}>{r.actorType || '—'}</Badge>
          <span className={adminName[r.actorId] ? 'text-ink' : 'font-mono text-xs text-ink-2'} title={r.actorId || undefined}>
            {actorLabel(r)}
          </span>
        </span>
      ),
    },
    { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-xs font-medium text-ink">{r.action}</span> },
    {
      key: 'target',
      label: 'Record',
      render: (r) => {
        const href = targetLink(r.targetType, r.targetId);
        const text = (
          <span className="font-mono text-xs">
            {r.targetType}
            {r.targetId ? ` · ${r.targetId}` : ''}
          </span>
        );
        return href ? (
          <Link to={href} onClick={(e) => e.stopPropagation()} className="text-navy hover:underline">{text}</Link>
        ) : (
          <span className="text-ink-2">{text}</span>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Audit log"
        subtitle="Every write in the console and the app, newest first."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />

      <Panel>
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-[150px_1fr_1fr_1fr_auto]">
          <Select
            aria-label="Who"
            value={filters.actorType}
            onChange={(v) => setFilters((p) => ({ ...p, actorType: v }))}
            emptyLabel="Anyone"
            options={[{ value: 'admin', label: 'Admins' }, { value: 'user', label: 'App users' }, { value: 'system', label: 'System' }]}
          />
          <input value={filters.action} onChange={set('action')} list="audit-actions" placeholder="Action, e.g. court.update" className={inputClass} />
          <datalist id="audit-actions">
            {ACTIONS.map((a) => <option key={a} value={a} />)}
          </datalist>
          <input value={filters.targetType} onChange={set('targetType')} placeholder="Record type, e.g. advocate" className={inputClass} />
          <input value={filters.targetId} onChange={set('targetId')} placeholder="Record ID" className={cn(inputClass, 'font-mono')} />
          {anyFilter && (
            <Button variant="ghost" icon={X} onClick={() => setFilters(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))}>
              Clear
            </Button>
          )}
        </div>

        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />

        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={setOpen}
          emptyText={anyFilter ? 'No entries match these filters' : 'No activity recorded yet'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreAuditLogs())} noun="entries" />
      </Panel>

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.action} subtitle={open && formatDateTime(open.at)} size="lg">
        {open && (
          <div className="space-y-5">
            <DetailList
              items={[
                ['Actor', `${actorLabel(open)} (${open.actorType || 'unknown'})`],
                ['IP address', open.ip, { mono: true }],
                ['Actor ID', open.actorId, { mono: true }],
                ['Record type', open.targetType],
                ['Record ID', open.targetId, { mono: true }],
              ]}
            />
            <div>
              <p className="mb-1.5 text-xs font-medium tracking-wide text-ink-3 uppercase">Full entry</p>
              <pre className="scroll-thin max-h-72 overflow-auto rounded-xl bg-surface-sunk p-3 font-mono text-xs leading-relaxed text-ink-2">
                {JSON.stringify(open, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
