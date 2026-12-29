import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Gavel, Link2, Loader2, Play, RefreshCw, RotateCw, Search } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import { inputClass } from '../components/ui/FormField';
import { LinkCourtDialog } from '../components/CourtPicker';
import { fetchComplexes, fetchMoreComplexes, mapComplex, refreshComplex } from '../store/slices/courtDataSlice';
import { addToast } from '../store/slices/uiSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { courtDataErrorMessage } from '../config/courtData';
import { compact, useDebounced } from '../utils/hooks';
import { usePolling } from '../utils/usePolling';
import { cn, formatDateTime } from '../utils/helpers';

const TABS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Not linked yet' },
  { value: 'true', label: 'Linked' },
];
const count = (v) => Number(v ?? 0).toLocaleString('en-IN');

function Stat({ label, value, tone }) {
  return (
    <div>
      <p className="text-xs text-ink-3">{label}</p>
      <p className={cn('text-lg font-semibold', tone || 'text-ink')}>{value}</p>
    </div>
  );
}

/** The directory walk: progress of the current / last run, totals, and "Run full update" (super). */
function StatusPanel({ status, onStart, starting, isSuper }) {
  const run = status?.run;
  const running = run?.status === 'running';
  const done = Number(run?.steps ?? 0);
  const total = done + Number(run?.pending ?? 0);
  const pct = total ? Math.round((done / total) * 100) : running ? 0 : 100;
  return (
    <Panel>
      <div className="space-y-4 p-5">
        {status && !status.providerEnabled && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Court data is switched off on the server, so updates and refreshes can’t run. The saved directory still shows.
          </p>
        )}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">
              {!run ? 'No update has run yet' : running ? 'Full update running…' : run.status === 'failed' ? 'The last full update failed' : 'Last full update finished'}
            </p>
            <p className="mt-0.5 text-xs text-ink-3">
              {run
                ? `${run.trigger === 'admin' ? 'Started by an admin' : 'Weekly automatic run'} · ${formatDateTime(run.startedAt)}${run.finishedAt ? ` → ${formatDateTime(run.finishedAt)}` : ''}`
                : 'Runs automatically every Sunday at 2:00 am (India time).'}
            </p>
            {run && (
              <div className="mt-3 max-w-xl">
                <div className="h-2 overflow-hidden rounded-full bg-surface-sunk">
                  <div
                    className={cn('h-full rounded-full transition-all', run.status === 'failed' ? 'bg-oxblood' : running ? 'bg-navy' : 'bg-green')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-ink-3">
                  {count(done)} of {count(total)} steps done
                  {Number(run.failed) > 0 && <span className="text-oxblood"> · {count(run.failed)} failed</span>}
                  {' · '}{count(run.requests)} requests to eCourts (free){Number(run.errors) > 0 && ` · ${count(run.errors)} errors`}
                </p>
              </div>
            )}
          </div>
          {isSuper && (
            <div className="shrink-0 text-right">
              <Button icon={running || starting ? undefined : Play} onClick={onStart} disabled={running || starting || (status && !status.providerEnabled)}>
                {(running || starting) && <Loader2 className="h-4 w-4 animate-spin" />}
                {running ? 'Running…' : 'Run full update now'}
              </Button>
              <p className="mt-1.5 flex items-center justify-end gap-1 text-xs text-ink-3">
                <CalendarClock className="h-3.5 w-3.5" /> Also runs every Sunday, 2:00 am
              </p>
            </div>
          )}
        </div>

        {status && (
          <div className="grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4 xl:grid-cols-8">
            <Stat label="Court complexes" value={count(status.complexes?.total)} />
            <Stat label="Linked to our courts" value={count(status.complexes?.mapped)} tone="text-green" />
            <Stat label="Not linked yet" value={count(status.complexes?.unmapped)} tone={status.complexes?.unmapped ? 'text-amber' : null} />
            <Stat label="Linked by admins" value={count(status.complexes?.adminMapped)} />
            <Stat label="Updated in last 24 h" value={count(status.complexes?.syncedLast24h)} />
            <Stat label="With errors" value={count(status.complexes?.withErrors)} tone={status.complexes?.withErrors ? 'text-oxblood' : null} />
            <Stat label="Courtrooms" value={count(status.courtrooms?.total)} />
            <Stat label="Judge not listed" value={count(status.courtrooms?.judgeNotListed)} />
          </div>
        )}
      </div>
    </Panel>
  );
}

export default function CourtDirectory() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isSuper = useSelector(selectIsSuper);
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.courtComplexes);
  const [tab, setTab] = useState(params.mapped || '');
  const [q, setQ] = useState(params.q || '');
  const [stateCode, setStateCode] = useState(params.state || '');
  const [states, setStates] = useState({}); // code → name, collected from loaded rows
  const [linking, setLinking] = useState(null);
  const [refreshing, setRefreshing] = useState(null);
  const [dirStatus, setDirStatus] = useState(null);
  const [starting, setStarting] = useState(false);
  const dq = useDebounced(q.trim());

  const query = useMemo(() => compact({ mapped: tab, q: dq.length >= 2 ? dq.slice(0, 100) : '', state: stateCode, limit: 50 }), [tab, dq, stateCode]);
  const load = () => dispatch(fetchComplexes(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  useEffect(() => {
    if (!items.length) return;
    setStates((prev) => {
      const next = { ...prev };
      items.forEach((c) => {
        if (c.stateCode && !next[c.stateCode]) next[c.stateCode] = c.stateName || c.stateCode;
      });
      return next;
    });
  }, [items]);

  // Status: every 5 s while a run is going, otherwise once a minute.
  const running = dirStatus?.run?.status === 'running';
  const loadStatus = () => adminApi.getCourtDirectoryStatus().then(setDirStatus).catch(() => {});
  usePolling(loadStatus, running ? 5000 : 60000);
  // When a run finishes, reload the list so new courtrooms / judges show.
  const [wasRunning, setWasRunning] = useState(false);
  useEffect(() => {
    if (wasRunning && !running) load();
    setWasRunning(running);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const startSync = async () => {
    setStarting(true);
    try {
      setDirStatus(await adminApi.startCourtDirectorySync());
      dispatch(addToast({ tone: 'success', message: 'Full update started. It works through every court in small steps; progress shows above.' }));
    } catch (e) {
      const p = toErrorPayload(e);
      dispatch(addToast({ tone: p.code === 'COURT_DIRECTORY_RUNNING' ? 'info' : 'error', message: courtDataErrorMessage(p) }));
      loadStatus();
    } finally {
      setStarting(false);
    }
  };

  const refresh = async (c) => {
    setRefreshing(c.id);
    try {
      await dispatch(refreshComplex(c.id)).unwrap();
      dispatch(addToast({ tone: 'success', message: `${c.complexName || c.complexCode}: courtrooms and judges updated.` }));
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(e) }));
    } finally {
      setRefreshing(null);
    }
  };

  const columns = [
    {
      key: 'complex',
      label: 'Court complex (eCourts)',
      render: (c) => (
        <div className="max-w-[20rem]">
          <p className="truncate font-medium text-ink" title={c.complexName || ''}>{c.complexName || 'No name given'}</p>
          <p className="truncate text-xs text-ink-3">
            <span className="font-mono">{c.complexCode}</span> · {[c.districtName, c.stateName].filter(Boolean).join(', ')}
          </p>
        </div>
      ),
    },
    {
      key: 'court',
      label: 'Our court',
      render: (c) =>
        c.court ? (
          <div className="max-w-[16rem]">
            <p className="truncate text-ink" title={c.court.name}>{c.court.name}</p>
            <Badge tone={c.mappingSource === 'admin' ? 'green' : 'blue'} dot={false} className="mt-0.5">{c.mappingSource === 'admin' ? 'Linked by an admin' : 'Matched automatically'}</Badge>
          </div>
        ) : (
          <Badge tone="amber">Not linked</Badge>
        ),
    },
    {
      key: 'rooms',
      label: 'Courtrooms',
      render: (c) => (
        <span className="whitespace-nowrap text-ink-2">
          {count(c.courtrooms)} <span className="text-ink-3">· {count(c.courtroomsWithJudge)} with a judge</span>
        </span>
      ),
    },
    {
      key: 'synced',
      label: 'Last updated',
      hideBelow: 'xl',
      render: (c) => (
        <div>
          <p className="whitespace-nowrap text-ink-3">{c.lastSyncedAt ? formatDateTime(c.lastSyncedAt) : 'Never'}</p>
          {c.syncError && <p className="max-w-56 truncate text-xs text-oxblood" title={c.syncError}>{c.syncError}</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (c) => (
        <Button
          variant="ghost"
          icon={refreshing === c.id ? undefined : RefreshCw}
          className="px-2.5 py-1.5 text-xs whitespace-nowrap"
          disabled={refreshing === c.id || (dirStatus && !dirStatus.providerEnabled)}
          onClick={(e) => {
            e.stopPropagation();
            refresh(c);
          }}
          title="Get this complex’s courtrooms and judges from eCourts now (free)"
        >
          {refreshing === c.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Refresh
        </Button>
      ),
    },
  ];

  const stateOptions = Object.entries(states).sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Court directory"
        subtitle="Court complexes, courtrooms and judges from eCourts. Link each complex to one of our courts so the app can show the right courtroom and judge."
        actions={<Button variant="secondary" icon={RotateCw} onClick={() => { load(); loadStatus(); }} disabled={status === 'loading'}>Refresh</Button>}
      />

      <StatusPanel status={dirStatus} onStart={startSync} starting={starting} isSuper={isSuper} />

      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 100))} placeholder="Complex name or code (2+ letters)" className={cn(inputClass, 'pl-9')} />
          </div>
          <div className="sm:w-56">
            <Select aria-label="State" value={stateCode} onChange={setStateCode} emptyLabel="All states" options={stateOptions} searchable />
          </div>
        </div>
        <ErrorState error={status === 'failed' ? { ...error, message: courtDataErrorMessage(error) } : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(c) => navigate(`/court-directory/${c.id}`)}
          rowMenu={(c) => [
            { label: 'Courtrooms & judges', icon: Gavel, onClick: () => navigate(`/court-directory/${c.id}`) },
            { label: c.court ? 'Change linked court' : 'Link to a court', icon: Link2, onClick: () => setLinking(c) },
            { label: 'Refresh courtrooms and judges', icon: RefreshCw, onClick: () => refresh(c), disabled: dirStatus && !dirStatus.providerEnabled },
          ]}
          emptyText={tab || dq || stateCode ? 'No complexes match these filters' : 'No complexes yet. Run a full update to fetch them from eCourts.'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreComplexes())} noun="complexes" />
      </Panel>

      {linking && (
        <LinkCourtDialog
          title={linking.court ? 'Change the linked court' : 'Link to one of our courts'}
          subtitle={linking.complexName || linking.complexCode}
          current={linking.court}
          allowUnlink
          note="A link set here is kept: the weekly update never overwrites it."
          onClose={() => setLinking(null)}
          onSave={async (courtId) => {
            await dispatch(mapComplex({ id: linking.id, courtId })).unwrap();
            dispatch(addToast({ tone: 'success', message: courtId ? 'Complex linked.' : 'Link removed.' }));
            loadStatus();
          }}
        >
          <div className="rounded-xl border border-line px-4 py-3 text-sm">
            <p className="font-medium text-ink">{linking.complexName || 'No name given'}</p>
            <p className="text-xs text-ink-3">
              Code <span className="font-mono">{linking.complexCode}</span> · {[linking.districtName, linking.stateName].filter(Boolean).join(', ')} · {count(linking.courtrooms)} courtrooms
            </p>
          </div>
        </LinkCourtDialog>
      )}
    </div>
  );
}
