import { Fragment, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ChevronDown, ChevronRight, Gavel, History, Link2, Loader2, RefreshCw, Search } from 'lucide-react';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { inputClass } from '../components/ui/FormField';
import { LinkCourtDialog } from '../components/CourtPicker';
import { mapComplex, refreshComplex } from '../store/slices/courtDataSlice';
import { addToast } from '../store/slices/uiSlice';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { courtDataErrorMessage } from '../config/courtData';
import { formatIstDate } from '../config/coupons';
import { cn, formatDateTime } from '../utils/helpers';

const count = (v) => Number(v ?? 0).toLocaleString('en-IN');

function BackLink() {
  return (
    <Link to="/court-directory" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Court directory
    </Link>
  );
}

/** "1 Jan 2025 – now" for one judge-history entry (to = null means sitting now). */
const period = (h) => `${h.from ? formatIstDate(h.from) : 'Earlier'} – ${h.to ? formatIstDate(h.to) : 'now'}`;

function Judges({ room }) {
  if (!room.judges?.length) return <Badge tone="amber" dot={false}>{room.judgeLabel || 'Judge not listed'}</Badge>;
  return (
    <ul className="space-y-0.5">
      {room.judges.map((j) => (
        <li key={j} className="flex items-start gap-1.5 text-ink">
          <Gavel className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" /> {j}
        </li>
      ))}
    </ul>
  );
}

/**
 * Courtrooms & Judges of one eCourts court complex (GET /court-directory/complexes/{id}/courtrooms).
 * Read-only and free: it comes from our saved directory. Refresh asks eCourts again (also free).
 */
export default function CourtComplexDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showClosed, setShowClosed] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState({}); // courtroom id → history shown
  const [refreshing, setRefreshing] = useState(false);
  const [linking, setLinking] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.listComplexCourtrooms(id, showClosed ? { includeInactive: 'true' } : undefined));
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [id, showClosed]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await dispatch(refreshComplex(id)).unwrap();
      dispatch(addToast({ tone: 'success', message: 'Courtrooms and judges updated from eCourts.' }));
      await load();
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(e) }));
    } finally {
      setRefreshing(false);
    }
  };

  if (!data) {
    return (
      <div>
        <BackLink />
        {error ? (
          <ErrorState error={{ ...error, message: error.status === 404 ? 'This court complex was not found.' : courtDataErrorMessage(error) }} onRetry={error.status === 404 ? undefined : load} />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading courtrooms…</p>
        )}
      </div>
    );
  }

  const c = data.complex;
  const term = q.trim().toLowerCase();
  const rooms = (data.courtrooms || []).filter(
    (r) => !term || [r.courtNo, r.courtName, r.division, ...(r.judges || [])].some((v) => String(v || '').toLowerCase().includes(term)),
  );
  const vacant = (data.courtrooms || []).filter((r) => r.isActive && !r.judges?.length).length;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <div className="min-w-0 lg:flex-1">
            <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight wrap-break-word text-ink">{c.complexName || 'Court complex'}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
              <span>Code <span className="font-mono">{c.complexCode}</span></span>
              <span>· {[c.districtName, c.stateName].filter(Boolean).join(', ')}</span>
              <span>· updated {c.lastSyncedAt ? formatDateTime(c.lastSyncedAt) : 'never'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
            <Button variant="secondary" icon={Link2} onClick={() => setLinking(true)}>{c.court ? 'Change linked court' : 'Link to a court'}</Button>
            <Button icon={refreshing ? undefined : RefreshCw} onClick={refresh} disabled={refreshing}>
              {refreshing && <Loader2 className="h-4 w-4 animate-spin" />}
              Refresh judges
            </Button>
          </div>
        </div>
      </div>

      {c.syncError && (
        <p className="flex items-start gap-2 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span><span className="font-semibold">Last update had a problem:</span> {c.syncError}</span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Panel className="px-5 py-4">
          <p className="text-xs text-ink-3">Our court</p>
          {c.court ? (
            <>
              <p className="mt-1 truncate font-medium text-ink" title={c.court.name}>{c.court.name}</p>
              <p className="text-xs text-ink-3">{c.mappingSource === 'admin' ? 'Linked by an admin' : 'Matched automatically'}</p>
            </>
          ) : (
            <Badge tone="amber" className="mt-1.5">Not linked yet</Badge>
          )}
        </Panel>
        <Panel className="px-5 py-4">
          <p className="text-xs text-ink-3">Courtrooms</p>
          <p className="mt-1 text-2xl font-semibold text-ink">{count(c.courtrooms)}</p>
        </Panel>
        <Panel className="px-5 py-4">
          <p className="text-xs text-ink-3">With a judge</p>
          <p className="mt-1 text-2xl font-semibold text-green">{count(c.courtroomsWithJudge)}</p>
        </Panel>
        <Panel className="px-5 py-4">
          <p className="text-xs text-ink-3">Judge not listed</p>
          <p className={cn('mt-1 text-2xl font-semibold', vacant ? 'text-amber' : 'text-ink')}>{count(vacant)}</p>
        </Panel>
      </div>

      <Panel>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Court no., court name or judge" className={cn(inputClass, 'pl-9')} />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2 sm:ml-auto">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="h-4 w-4 accent-navy" />
            Show courtrooms no longer on eCourts
          </label>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-ink-3" />}
        </div>
        <ErrorState error={error ? { ...error, message: courtDataErrorMessage(error) } : null} onRetry={load} className="mx-4 mb-4" />

        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-160 text-sm">
            <thead className="bg-surface-sunk/60 text-left text-xs font-medium text-ink-3">
              <tr>
                <th className="w-28 px-4 py-2.5">Court no.</th>
                <th className="px-4 py-2.5">Court name</th>
                <th className="px-4 py-2.5">Judge(s)</th>
                <th className="w-36 px-4 py-2.5">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!rooms.length ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-ink-3">
                    {term ? 'No courtroom matches your search.' : 'No courtrooms saved for this complex yet. Use “Refresh judges”.'}
                  </td>
                </tr>
              ) : (
                rooms.map((r) => {
                  const expanded = open[r.id];
                  const past = (r.history || []).length;
                  return (
                    <Fragment key={r.id}>
                      <tr className={cn('align-top', !r.isActive && 'opacity-60')}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold text-ink">{r.courtNo || '—'}</td>
                        <td className="px-4 py-3">
                          <p className="text-ink">{r.courtName || <span className="text-ink-4">No name given</span>}</p>
                          <p className="text-xs text-ink-3">
                            {[r.division, !r.isActive && 'No longer on eCourts', r.lastSeenAt && `seen ${formatIstDate(r.lastSeenAt)}`].filter(Boolean).join(' · ')}
                          </p>
                        </td>
                        <td className="px-4 py-3"><Judges room={r} /></td>
                        <td className="px-4 py-3">
                          {past ? (
                            <button
                              type="button"
                              onClick={() => setOpen((p) => ({ ...p, [r.id]: !p[r.id] }))}
                              aria-expanded={Boolean(expanded)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-navy hover:bg-navy-soft"
                            >
                              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              {past} {past === 1 ? 'entry' : 'entries'}
                            </button>
                          ) : (
                            <span className="text-xs text-ink-4">No history</span>
                          )}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-surface-sunk/40">
                          <td />
                          <td colSpan={3} className="px-4 pb-4">
                            <p className="mb-2 flex items-center gap-1.5 pt-2 text-xs font-medium text-ink-3"><History className="h-3.5 w-3.5" /> Who sat in this courtroom (newest first)</p>
                            <ol className="space-y-1.5">
                              {r.history.map((h, i) => (
                                <li key={`${h.from}-${i}`} className="flex flex-wrap items-baseline gap-x-3 text-sm">
                                  <span className={cn('w-52 shrink-0 text-xs', h.to ? 'text-ink-3' : 'font-medium text-green')}>{period(h)}</span>
                                  <span className={h.judges?.length ? 'text-ink' : 'text-ink-3 italic'}>{h.judgeLabel}</span>
                                </li>
                              ))}
                            </ol>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-3 text-xs text-ink-3">
          {rooms.length} of {data.courtrooms?.length ?? 0} courtrooms{data.source ? ` · Source: ${data.source}` : ''} · Free to view: this comes from our saved copy.
        </p>
      </Panel>

      {linking && (
        <LinkCourtDialog
          title={c.court ? 'Change the linked court' : 'Link to one of our courts'}
          subtitle={c.complexName || c.complexCode}
          current={c.court}
          allowUnlink
          note="A link set here is kept: the weekly update never overwrites it."
          onClose={() => setLinking(false)}
          onSave={async (courtId) => {
            await dispatch(mapComplex({ id, courtId })).unwrap();
            dispatch(addToast({ tone: 'success', message: courtId ? 'Complex linked.' : 'Link removed.' }));
            load();
          }}
        />
      )}
    </div>
  );
}
