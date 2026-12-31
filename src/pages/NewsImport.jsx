import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, Ban, CheckCircle2, Clock, Loader2, Play, Plus, RotateCw, Save, X, XCircle } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { errorClass, inputClass } from '../components/ui/FormField';
import { addToast } from '../store/slices/uiSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { toList } from '../services/normalize';
import { formatIstDateTime } from '../config/coupons';
import { FILTER_LISTS, STOP_REASON, dropReasonLabel, hostOf, newsErrorMessage } from '../config/legalNews';
import { cn } from '../utils/helpers';

const count = (v) => Number(v ?? 0).toLocaleString('en-IN');

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl bg-surface-sunk px-4 py-3">
      <p className="text-xs text-ink-3">{label}</p>
      <p className={cn('mt-0.5 text-lg font-semibold', tone || 'text-ink')}>{value}</p>
      {sub && <p className="text-xs text-ink-3">{sub}</p>}
    </div>
  );
}

const OnOff = ({ on, yes = 'On', no = 'Off' }) => <Badge tone={on ? 'green' : 'slate'}>{on ? yes : no}</Badge>;

/* ------------------------------ Run report ------------------------------ */

/** The report of one import. Its inner shapes aren't fixed, so lists and maps are read loosely. */
function RunReport({ run }) {
  if (!run) return <p className="text-sm text-ink-3">No import has run yet.</p>;
  const dropped = run.dropped && typeof run.dropped === 'object' ? Object.entries(run.dropped).filter(([, n]) => Number(n) > 0) : [];
  const droppedTotal = dropped.reduce((s, [, n]) => s + Number(n), 0);
  const byQuery = Array.isArray(run.byQuery)
    ? run.byQuery
    : Object.entries(run.byQuery || {}).map(([query, v]) => ({ query, ...(typeof v === 'object' ? v : { fetched: v }) }));
  const samples = (run.droppedSamples || []).map((d) => (typeof d === 'string' ? { title: d } : d));
  const failed = (run.failedQueries || []).map((q) => (typeof q === 'string' ? { query: q } : q));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="GNews calls used" value={count(run.callsUsed)} />
        <Stat label="Articles fetched" value={count(run.fetched)} />
        <Stat label="Kept" value={count(run.kept)} tone="text-green" />
        <Stat label="Kept with full text" value={count(run.keptWithBody)} />
        <Stat label="Kept without text" value={count(run.keptWithoutBody)} tone={run.keptWithoutBody ? 'text-amber' : null} sub={run.keptWithoutBody ? 'Summary + link only' : null} />
        <Stat label="Dropped" value={count(droppedTotal)} />
      </div>

      {failed.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {failed.length} search{failed.length === 1 ? '' : 'es'} failed:{' '}
            {failed.map((f) => `${f.query || f.q || 'search'}${f.error ? ` (${f.error})` : ''}`).join(', ')}
          </span>
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Why articles were dropped</h4>
          {dropped.length ? (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {dropped.sort((a, b) => b[1] - a[1]).map(([reason, n]) => (
                <li key={reason} className="flex justify-between px-4 py-2 text-sm">
                  <span className="text-ink-2">{dropReasonLabel(reason)}</span>
                  <span className="font-medium text-ink">{count(n)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">Nothing was dropped.</p>
          )}
        </div>
        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Each search</h4>
          {byQuery.length ? (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-surface-sunk/60 text-left text-xs text-ink-3">
                  <tr><th className="px-4 py-2">Search</th><th className="px-4 py-2 text-right">Fetched</th><th className="px-4 py-2 text-right">Kept</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {byQuery.map((q, i) => (
                    <tr key={q.query || i}>
                      <td className="px-4 py-2 text-ink-2">{q.query || q.q || q.name || `Search ${i + 1}`}</td>
                      <td className="px-4 py-2 text-right text-ink-2">{q.fetched ?? '—'}</td>
                      <td className="px-4 py-2 text-right font-medium text-ink">{q.kept ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-3">No per-search numbers.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Kept ({(run.keptTitles || []).length})</h4>
          {run.keptTitles?.length ? (
            <ul className="space-y-1.5 text-sm">
              {run.keptTitles.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-ink-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green" /> {typeof t === 'string' ? t : t.title}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">Nothing new was kept.</p>
          )}
        </div>
        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Some dropped articles</h4>
          {samples.length ? (
            <ul className="space-y-1.5 text-sm">
              {samples.map((d, i) => (
                <li key={i} className="text-ink-3">
                  <span className="text-ink-2">{d.title || 'Untitled'}</span>
                  {d.reason && <Badge tone="slate" dot={false} className="ml-1.5">{dropReasonLabel(d.reason)}</Badge>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">No examples.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Status tab ------------------------------ */

function StatusTab() {
  const dispatch = useDispatch();
  const isSuper = useSelector(selectIsSuper);
  const [st, setSt] = useState(null);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(false);

  const load = async () => {
    setError(null);
    try {
      setSt(await adminApi.getLegalNewsStatus());
    } catch (e) {
      setError(toErrorPayload(e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  const run = async () => {
    setRunning(true);
    try {
      const report = await adminApi.runLegalNewsImport();
      dispatch(addToast({ tone: 'success', message: `Import finished: ${count(report?.kept)} kept from ${count(report?.fetched)} articles.` }));
      await load();
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: newsErrorMessage(toErrorPayload(e)) }));
    } finally {
      setRunning(false);
    }
  };

  if (error) return <ErrorState error={{ ...error, message: newsErrorMessage(error) }} onRetry={load} className="m-4" />;
  if (!st) return <p className="flex items-center gap-2 p-6 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  const cap = Number(st.cap ?? 0);
  const used = Number(st.callsToday ?? 0);
  const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : 0;
  const stop = st.stoppedToday ? STOP_REASON[st.stopReason] || { label: `Stopped: ${st.stopReason || 'unknown reason'}`, todo: '' } : null;
  const left = Math.max(0, cap - used);

  return (
    <div className="space-y-6 p-5">
      {stop && (
        <p className="flex items-start gap-2 rounded-xl bg-oxblood-soft px-4 py-3 text-sm text-oxblood">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span><span className="font-semibold">Imports stopped for today: {stop.label}.</span> {stop.todo}</span>
        </p>
      )}
      {!st.keyConfigured && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          No GNews API key is set on the server, so nothing is imported. The key goes in the key file on the server.
        </p>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="flex items-center gap-2 text-ink-3">News source <span className="font-medium text-ink-2">{st.provider === 'gnews' ? 'GNews' : st.provider || '—'}</span></span>
          <span className="flex items-center gap-2 text-ink-3">API key <OnOff on={st.keyConfigured} yes="Set" no="Not set" /></span>
          <span className="flex items-center gap-2 text-ink-3" title="Off: the app shows only the summary and “Read the original”">Full article text in the app <OnOff on={st.showFullContent} yes="Shown" no="Hidden" /></span>
          <span className="flex items-center gap-2 text-ink-3" title="On: kept articles go live at once">Publish straight away <OnOff on={st.autoPublish} /></span>
        </div>
        {isSuper && (
          <div className="shrink-0 text-right">
            <Button icon={running ? undefined : Play} onClick={run} disabled={running || left < 1 || !st.keyConfigured}>
              {running && <Loader2 className="h-4 w-4 animate-spin" />}
              {running ? 'Importing…' : 'Run an import now'}
            </Button>
            <p className="mt-1 text-xs text-ink-3">Uses up to 7 of today’s {count(cap)} calls.</p>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-surface-sunk px-4 py-3 sm:col-span-1">
          <p className="text-xs text-ink-3">GNews calls today (UTC day)</p>
          <p className="mt-0.5 text-lg font-semibold text-ink">{count(used)} <span className="text-sm font-normal text-ink-3">of {count(cap)}</span></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
            <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-oxblood' : pct >= 80 ? 'bg-amber' : 'bg-green')} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-3">Resets at 5:30 am India time.</p>
        </div>
        <Stat label="Last import" value={st.lastRunAt ? formatIstDateTime(st.lastRunAt) : 'Never'} />
        <Stat label="Last successful import" value={st.lastSuccessAt ? formatIstDateTime(st.lastSuccessAt) : 'Never'} tone={st.lastRunAt && st.lastSuccessAt !== st.lastRunAt ? 'text-amber' : null} />
      </div>

      <p className="flex items-start gap-2 text-xs leading-5 text-ink-3">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Runs automatically every 2 hours (6 searches + national headlines, about 84 calls a day). Articles are kept when they match a keyword, have no blocked word,
        are in English, are under 72 hours old and aren’t a duplicate. Text cut short by the GNews plan is saved without a body.
      </p>

      <Panel title="Last import report">
        <div className="px-5 pb-5">
          <RunReport run={st.lastRun} />
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------ Filters tab ------------------------------ */

/** Editable word list: chips with remove buttons and an "add" box (comma or Enter adds; paste several at once). */
function ListEditor({ list, words, onChange, error }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft.split(/[,\n]/).map((w) => (list.key === 'trustedPublishers' ? hostOf(w) : w.trim().toLowerCase())).filter(Boolean);
    const tooLong = parts.find((w) => w.length > list.max);
    if (tooLong) return;
    onChange([...new Set([...words, ...parts])]);
    setDraft('');
  };
  const tooLong = draft.split(/[,\n]/).some((w) => w.trim().length > list.max);
  return (
    <section className={cn('rounded-xl border p-4', error ? 'border-oxblood/50' : 'border-line')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold text-ink">
          {list.label} <span className="font-normal text-ink-3">({words.length})</span>
        </h4>
      </div>
      <p className="mt-0.5 text-xs leading-5 text-ink-3">{list.help}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {words.length ? (
          words.map((w) => (
            <span key={w} className="inline-flex items-center gap-1 rounded-full bg-surface-sunk py-1 pr-1 pl-2.5 text-xs text-ink-2">
              {w}
              <button type="button" onClick={() => onChange(words.filter((x) => x !== w))} aria-label={`Remove ${w}`} className="rounded-full p-0.5 text-ink-3 hover:bg-surface hover:text-oxblood">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))
        ) : (
          <span className="text-xs text-ink-4">Empty</span>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={`${list.placeholder} (Enter to add; separate several with commas)`}
          className={cn(inputClass, 'flex-1', tooLong && errorClass)}
          aria-label={`Add to ${list.label}`}
        />
        <Button variant="secondary" icon={Plus} onClick={add} disabled={!draft.trim() || tooLong}>Add</Button>
      </div>
      {tooLong && <p className="mt-1 text-xs text-oxblood">Each entry can be at most {list.max} characters.</p>}
      {error && <p className="mt-1 text-xs text-oxblood">{error}</p>}
    </section>
  );
}

function FiltersTab() {
  const dispatch = useDispatch();
  const [saved, setSaved] = useState(null);
  const [lists, setLists] = useState(null);
  const [error, setError] = useState(null);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const fill = (f) => {
    const clean = Object.fromEntries(FILTER_LISTS.map((l) => [l.key, Array.isArray(f?.[l.key]) ? f[l.key] : []]));
    setSaved(clean);
    setLists(clean);
  };
  useEffect(() => {
    adminApi.getLegalNewsFilters().then(fill).catch((e) => setError(toErrorPayload(e)));
  }, []);

  const changed = useMemo(
    () => (lists && saved ? FILTER_LISTS.filter((l) => JSON.stringify(lists[l.key]) !== JSON.stringify(saved[l.key])).map((l) => l.key) : []),
    [lists, saved],
  );

  const save = async () => {
    if (!lists.keywords.length) {
      setErrs({ keywords: 'Keep at least one keyword, or nothing will be imported.' });
      return;
    }
    setBusy(true);
    setErrs({});
    try {
      // Each list sent replaces the stored one, so send only the changed lists.
      fill(await adminApi.updateLegalNewsFilters(Object.fromEntries(changed.map((k) => [k, lists[k]]))));
      dispatch(addToast({ tone: 'success', message: 'Filter lists saved. They’re used from the next import.' }));
    } catch (e) {
      const p = toErrorPayload(e);
      setErrs(Object.fromEntries(Object.entries(fieldErrors(p)).map(([k, v]) => [k.split('.')[0], v])));
      dispatch(addToast({ tone: 'error', message: newsErrorMessage(p) }));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <ErrorState error={{ ...error, message: newsErrorMessage(error) }} className="m-4" />;
  if (!lists) return <p className="flex items-center gap-2 p-6 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-3">Words are saved in lower case, and plurals match too. Changes are used from the next import; nothing needs to be deployed.</p>
        <div className="flex shrink-0 gap-2">
          {changed.length > 0 && <Button variant="ghost" onClick={() => { setLists(saved); setErrs({}); }}>Undo changes</Button>}
          <Button icon={busy ? undefined : Save} onClick={save} disabled={busy || !changed.length}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {changed.length ? `Save ${changed.length} list${changed.length === 1 ? '' : 's'}` : 'Save'}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        {FILTER_LISTS.map((l) => (
          <ListEditor
            key={l.key}
            list={l}
            words={lists[l.key]}
            error={errs[l.key]}
            onChange={(v) => {
              setLists((p) => ({ ...p, [l.key]: v }));
              if (errs[l.key]) setErrs((p) => ({ ...p, [l.key]: undefined }));
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Blocked publishers tab ------------------------------ */

function PublishersTab() {
  const dispatch = useDispatch();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [host, setHost] = useState('');
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [unblocking, setUnblocking] = useState(null);

  const load = async () => {
    setError(null);
    try {
      setItems(toList(await adminApi.listBlockedPublishers()).items);
    } catch (e) {
      setError(toErrorPayload(e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  const block = async (e) => {
    e.preventDefault();
    const h = hostOf(host);
    if (!h || h.length < 3 || !h.includes('.')) {
      setErrs({ host: 'Type the website name, e.g. example.com (a full link works too).' });
      return;
    }
    setBusy(true);
    setErrs({});
    try {
      const res = await adminApi.blockPublisher(host.trim(), reason.trim() || undefined);
      dispatch(addToast({ tone: 'success', message: `${res.host} blocked. ${count(res.hiddenItems)} of its news item${res.hiddenItems === 1 ? '' : 's'} hidden.` }));
      setHost('');
      setReason('');
      load();
    } catch (err) {
      const p = toErrorPayload(err);
      setErrs(fieldErrors(p));
      dispatch(addToast({ tone: 'error', message: newsErrorMessage(p) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 p-5">
      <form onSubmit={block} noValidate className="rounded-xl border border-line p-4">
        <h4 className="text-sm font-semibold text-ink">Block a publisher</h4>
        <p className="mt-0.5 text-xs text-ink-3">All of its news items are hidden at once, and future imports skip it. Unblocking shows them again.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div>
            <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Website, e.g. example.com" className={cn(inputClass, errs.host && errorClass)} aria-label="Publisher website" />
            {errs.host && <p className="mt-1 text-xs text-oxblood">{errs.host}</p>}
          </div>
          <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional), e.g. publisher request" className={inputClass} aria-label="Reason" />
          <Button type="submit" variant="danger" icon={busy ? undefined : Ban} disabled={busy || !host.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Block
          </Button>
        </div>
      </form>

      {error && <ErrorState error={{ ...error, message: newsErrorMessage(error) }} onRetry={load} />}
      {!items ? (
        !error && <p className="flex items-center gap-2 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : items.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {items.map((p) => (
            <li key={p.host} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-medium text-ink">{p.host}</p>
                <p className="text-xs text-ink-3">
                  {[p.reason, `blocked ${formatIstDateTime(p.createdAt)}`, `${count(p.hiddenItems)} item${p.hiddenItems === 1 ? '' : 's'} hidden`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Button variant="secondary" className="shrink-0 px-3 py-1.5 text-xs" onClick={() => setUnblocking(p)}>Unblock</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-surface-sunk px-4 py-8 text-center text-sm text-ink-3">No publishers are blocked.</p>
      )}

      <ConfirmDialog
        open={Boolean(unblocking)}
        title={`Unblock ${unblocking?.host}?`}
        message="Its news items show again (except ones taken down one by one), and future imports include it."
        confirmLabel="Unblock"
        onClose={() => setUnblocking(null)}
        onConfirm={async () => {
          const p = unblocking;
          setUnblocking(null);
          try {
            await adminApi.unblockPublisher(p.host);
            dispatch(addToast({ tone: 'success', message: `${p.host} unblocked.` }));
            load();
          } catch (e) {
            dispatch(addToast({ tone: 'error', message: newsErrorMessage(toErrorPayload(e)) }));
          }
        }}
      />
    </div>
  );
}

/* ------------------------------ Page ------------------------------ */

const TABS = [
  { value: 'status', label: 'Import status' },
  { value: 'filters', label: 'Filter words' },
  { value: 'publishers', label: 'Blocked publishers' },
];

export default function NewsImport() {
  const [tab, setTab] = useState('status');
  const [key, setKey] = useState(0);
  return (
    <div className="space-y-6">
      <PageHeader
        title="News import"
        subtitle="Legal news brought in automatically from GNews. Choose which words keep or drop an article, block publishers, and check each import."
        actions={<Button variant="secondary" icon={RotateCw} onClick={() => setKey((k) => k + 1)}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div key={`${tab}-${key}`}>
          {tab === 'status' && <StatusTab />}
          {tab === 'filters' && <FiltersTab />}
          {tab === 'publishers' && <PublishersTab />}
        </div>
      </Panel>
      <p className="text-xs text-ink-3">
        To take one article down, open it under News &amp; blogs → Imported news. Switching the news source, the API key or full text on/off is done on the server.
      </p>
    </div>
  );
}
