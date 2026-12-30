import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle, ExternalLink, Eye, EyeOff, Globe, Info, Landmark, Loader2, Pencil, Plus, RotateCw, Search, ShieldCheck, SquarePlay, Trash2,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { errorClass, inputClass } from '../components/ui/FormField';
import { Segmented } from '../components/ui/FormSteps';
import { CourtPicker } from '../components/CourtPicker';
import { addToast } from '../store/slices/uiSlice';
import { selectRoles } from '../store/slices/authSlice';
import { canAccess } from '../config/resources';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { toList } from '../services/normalize';
import {
  COURT_TYPE_LABEL, DISCOVERY_STATUS, LINK_SOURCE, LINK_STATUS, LINK_TYPES, STREAM_KIND, courtDataErrorMessage, isAllahabad, isYoutube,
  linkTypeLabel, streamUrlProblem,
} from '../config/courtData';
import { compact, useDebounced } from '../utils/hooks';
import { cn, formatDateTime } from '../utils/helpers';

const TYPE_ORDER = LINK_TYPES.map((t) => t.value);
const allLinks = (row) => TYPE_ORDER.flatMap((t) => row.links?.[t] || []);

/* ------------------------------ Add / edit form ------------------------------ */

function Field({ label, hint, error, children }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      {children}
      {error ? <p className="mt-1 text-xs text-oxblood">{error}</p> : hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/**
 * Add or edit a link. `link` (edit) comes from the grouped list: hidden = status "hidden".
 * The court is chosen when adding and can't change afterwards.
 */
function StreamForm({ link, court: presetCourt, onClose, onSaved }) {
  const [court, setCourt] = useState(presetCourt ?? null);
  const [type, setType] = useState(link?.type ?? 'live_stream');
  const [title, setTitle] = useState(link?.title ?? '');
  const [url, setUrl] = useState(link?.url ?? '');
  const [official, setOfficial] = useState(link?.kind === 'youtube');
  const [sortOrder, setSortOrder] = useState(String(link?.sortOrder ?? 0));
  const [isActive, setIsActive] = useState(link ? link.status !== 'hidden' : true);
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const youtube = isYoutube(url);
  const typeInfo = LINK_TYPES.find((t) => t.value === type);

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!link && !court) local.courtId = 'Choose the court.';
    if (!title.trim()) local.title = 'Give the link a name, e.g. “Court hall 1 live”.';
    else if (title.trim().length > 120) local.title = 'At most 120 characters.';
    const problem = streamUrlProblem(url.trim(), official, court);
    if (problem) local.url = problem;
    const order = Number(sortOrder);
    if (!Number.isInteger(order) || order < 0 || order > 1000) local.sortOrder = 'A whole number from 0 to 1000.';
    setErrs(local);
    if (Object.keys(local).length) return;

    const all = { type, title: title.trim(), url: url.trim(), sortOrder: order, isActive, ...(youtube ? { officialYoutube: official } : {}) };
    let body = all;
    if (link) {
      const before = { type: link.type, title: link.title, url: link.url, sortOrder: link.sortOrder, isActive: link.status !== 'hidden' };
      body = Object.fromEntries(Object.entries(all).filter(([k, v]) => k !== 'officialYoutube' && v !== before[k]));
      if (youtube && body.url) body.officialYoutube = official; // a changed YouTube link needs the confirmation again
      if (!Object.keys(body).length) return onClose();
    }
    setBusy(true);
    setError(null);
    try {
      if (link) await adminApi.updateCourtLiveStream(link.id, body);
      else await adminApi.createCourtLiveStream({ courtId: court.id, ...body });
      onSaved(link ? 'Link saved.' : `“${linkTypeLabel(type)}” link added to ${court.name}.`);
      onClose();
    } catch (err) {
      const p = toErrorPayload(err);
      setErrs(fieldErrors(p));
      setError({ ...p, message: p.fields?.length ? 'Please check the marked fields.' : courtDataErrorMessage(p) });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={link ? 'Edit link' : 'Add a court link'}
      subtitle="Only official links: a .gov.in or .nic.in website, or the court’s own YouTube channel."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="stream-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {link ? 'Save' : 'Add link'}
          </Button>
        </>
      }
    >
      <form id="stream-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={error} />
        <Field label="Court" error={errs.courtId}>
          {link ? (
            <p className="flex items-center gap-2 rounded-lg bg-surface-sunk px-3 py-2 text-sm text-ink-2"><Landmark className="h-4 w-4 text-ink-3" /> {court?.name || 'Court'}</p>
          ) : (
            <CourtPicker value={court} onChange={setCourt} invalid={Boolean(errs.courtId)} />
          )}
        </Field>
        <Field label="Type of link" hint={typeInfo?.help} error={errs.type}>
          <Segmented label="Type of link" value={type} onChange={setType} options={LINK_TYPES} />
        </Field>
        <Field label="Name" hint="Shown to people in the app, e.g. “Court hall 1 live” or “Join hearing: Court 5”." error={errs.title}>
          <input value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="Court hall 1 live" className={cn(inputClass, errs.title && errorClass)} />
        </Field>
        <Field label="Link" error={errs.url}>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…gov.in/live" className={cn(inputClass, errs.url && errorClass)} />
          {!errs.url && (
            <p className="mt-1 text-xs text-ink-3">
              Paste the full address from the court’s official website{isAllahabad(court) ? ' (allahabadhighcourt.in links are allowed for this court)' : ''} or YouTube channel.
            </p>
          )}
        </Field>
        {youtube && (
          <label className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm', errs.url && !official ? 'border-oxblood/50' : 'border-line')}>
            <input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            <span>
              <span className="font-medium text-ink">This is the court’s official channel.</span>
              <span className="block text-xs text-ink-3">YouTube links are allowed only for the court’s own channel. Check it is linked from the court’s official website.</span>
            </span>
          </label>
        )}
        <p className="flex items-start gap-2 rounded-xl bg-surface-sunk px-3.5 py-3 text-xs leading-5 text-ink-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="font-medium text-ink-2">Open the link in your own browser first.</span> Some court sites (for example the Supreme Court, Gauhati,
            Patna and Karnataka) block our server’s checker but open fine in a browser. Links added here are not checked, so they can still be saved, and the
            weekly check never marks them broken.
          </span>
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Order" hint="Lower numbers show first within this type." error={errs.sortOrder}>
            <input type="number" min="0" max="1000" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={cn(inputClass, errs.sortOrder && errorClass)} />
          </Field>
          <label className="flex items-start gap-3 pt-7 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            <span>
              <span className="font-medium text-ink">Show in the app</span>
              <span className="block text-xs text-ink-3">Untick to hide it. A hidden link that was found automatically stays hidden after later searches.</span>
            </span>
          </label>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Court cards ------------------------------ */

function LinkRow({ link, canEdit, busy, onEdit, onToggle, onRemove }) {
  const st = LINK_STATUS[link.status] || { short: link.status, tone: 'slate', label: link.status };
  const kind = STREAM_KIND[link.kind];
  const src = LINK_SOURCE[link.source];
  const PlatformIcon = link.platform === 'youtube' ? SquarePlay : Globe; // YouTube opens in the YouTube app
  return (
    <li className={cn('flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start', link.status !== 'active' && 'bg-surface-sunk/40')}>
      <PlatformIcon className={cn('mt-0.5 hidden h-4 w-4 shrink-0 sm:block', link.platform === 'youtube' ? 'text-oxblood' : 'text-ink-3')} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-3" />}
          <span className="min-w-0 break-words">{link.title}</span>
          <span title={st.label}><Badge tone={st.tone}>{st.short}</Badge></span>
          {src && <Badge tone={src.tone} dot={false}>{src.label}</Badge>}
          {kind && <span title={kind.label}><Badge tone="slate" dot={false}>{kind.short}</Badge></span>}
        </p>
        <a href={link.url} target="_blank" rel="noreferrer noopener" className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-navy hover:underline">
          <span className="truncate">{link.url.replace(/^https:\/\//, '')}</span> <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
        <p className="mt-0.5 text-xs text-ink-3">
          {[
            link.note,
            link.source === 'discovered' && (link.lastCheckedAt ? `checked ${formatDateTime(link.lastCheckedAt)}` : 'not checked yet'),
            link.status === 'broken' && `failed ${link.failCount} check${link.failCount === 1 ? '' : 's'}`,
            link.foundAt && `found ${formatDateTime(link.foundAt)}`,
          ].filter(Boolean).join(' · ')}
        </p>
      </div>
      {canEdit && (
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" icon={Pencil} className="px-2.5 py-1.5 text-xs" onClick={onEdit}>Edit</Button>
          <Button variant="ghost" icon={link.status === 'hidden' ? Eye : EyeOff} className="px-2.5 py-1.5 text-xs" disabled={busy} onClick={onToggle}>
            {link.status === 'hidden' ? 'Show' : 'Hide'}
          </Button>
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove link"
            title="Remove"
            className="rounded-md p-1.5 text-ink-3 transition hover:bg-oxblood-soft hover:text-oxblood"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </li>
  );
}

function CourtCard({ row, typeFilter, canEdit, busyId, onAdd, onEdit, onToggle, onRemove }) {
  const total = allLinks(row).length;
  const disc = row.discovery;
  const ds = disc && (DISCOVERY_STATUS[disc.status] || { label: disc.status, tone: 'slate' });
  const types = typeFilter ? LINK_TYPES.filter((t) => t.value === typeFilter) : LINK_TYPES;
  return (
    <Panel>
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
            {row.court.name}
            {COURT_TYPE_LABEL[row.court.type] && <Badge tone="navy" dot={false}>{COURT_TYPE_LABEL[row.court.type]}</Badge>}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
            <span>{row.court.state}</span>
            {disc ? (
              <>
                <span>· Website search:</span>
                <span title={ds.help}><Badge tone={ds.tone}>{ds.label}</Badge></span>
                {disc.lastRunAt && <span>{formatDateTime(disc.lastRunAt)}</span>}
                {disc.homepageUrl && (
                  <a href={disc.homepageUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 text-navy hover:underline">
                    website <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </>
            ) : (
              <span>· Website never searched</span>
            )}
          </p>
          {disc?.error && <p className="mt-1 text-xs text-oxblood">{disc.error}</p>}
        </div>
        {canEdit && <Button variant="secondary" icon={Plus} className="shrink-0" onClick={() => onAdd(row.court)}>Add link</Button>}
      </div>

      {total === 0 ? (
        <p className="flex items-start gap-2 px-5 py-4 text-sm text-ink-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
          No links yet.{disc ? ' The website search found nothing usable, so add the links by hand.' : ''}
        </p>
      ) : (
        <div className="divide-y divide-line">
          {types.map((t) => {
            const links = row.links?.[t.value] || [];
            return (
              <section key={t.value}>
                <p className="flex items-center gap-2 bg-surface-sunk/50 px-5 py-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">
                  {t.label} <span className="font-normal tracking-normal normal-case">({links.length})</span>
                </p>
                {links.length ? (
                  <ul className="divide-y divide-line">
                    {links.map((l) => (
                      <LinkRow
                        key={l.id}
                        link={l}
                        canEdit={canEdit}
                        busy={busyId === l.id}
                        onEdit={() => onEdit(l, row.court)}
                        onToggle={() => onToggle(l)}
                        onRemove={() => onRemove(l)}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 py-2.5 text-xs text-ink-4">None</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------ Website search (discovery) ------------------------------ */

function DiscoveryTab({ onChanged }) {
  const dispatch = useDispatch();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(null);

  const load = async () => {
    setError(null);
    try {
      setItems(toList(await adminApi.listLiveStreamDiscovery()).items);
    } catch (e) {
      setError(toErrorPayload(e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  const run = async (row) => {
    setRunning(row.court.id);
    try {
      const res = await adminApi.runLiveStreamDiscovery(row.court.id);
      setItems((prev) => prev.map((x) => (x.court?.id === row.court.id ? res : x)));
      dispatch(addToast({ tone: 'success', message: `${row.courtName}: search finished (${DISCOVERY_STATUS[res.status]?.label || res.status}).` }));
      onChanged();
    } catch (e) {
      const p = toErrorPayload(e);
      // Big sites can outlast the gateway: the search keeps running on the server.
      if (p.status === 504 || p.status === 0) {
        dispatch(addToast({ tone: 'info', message: `${row.courtName}: still searching (big site). Reload in a minute to see the result.` }));
        setTimeout(() => {
          load();
          onChanged();
        }, 60000);
      } else dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(p) }));
    } finally {
      setRunning(null);
    }
  };

  if (error) return <ErrorState error={{ ...error, message: courtDataErrorMessage(error) }} onRetry={load} className="m-4" />;
  if (!items) return <p className="flex items-center gap-2 p-6 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  return (
    <div>
      <p className="flex items-start gap-2.5 border-b border-line px-5 py-3 text-sm text-ink-2">
        <Search className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        <span>
          The app searches the websites of the Supreme Court and 25 High Courts every Sunday at 3:00 am (free). Each search also removes found links that
          today’s rules reject, like rules PDFs, notices and one-off event videos. If a site gives “Nothing found” or “Error”, add its links by hand.
        </span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-180 text-sm">
          <thead className="bg-surface-sunk/60 text-left text-xs font-medium text-ink-3">
            <tr>
              <th className="px-4 py-2.5">Court</th>
              <th className="px-4 py-2.5">Result</th>
              <th className="px-4 py-2.5">Links found</th>
              <th className="px-4 py-2.5">Last search</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((row) => {
              const ds = DISCOVERY_STATUS[row.status] || { label: row.status, tone: 'slate' };
              return (
                <tr key={row.court?.id || row.courtName} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{row.court?.name || row.courtName}</p>
                    {row.homepageUrl && (
                      <a href={row.homepageUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs text-navy hover:underline">
                        {row.homepageUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <Badge tone={ds.tone}>{ds.label}</Badge>
                    <p className="mt-1 text-xs text-ink-3">{row.error || ds.help}</p>
                  </td>
                  <td className="px-4 py-3">
                    {row.links?.length ? (
                      <ul className="space-y-1.5">
                        {row.links.map((l) => (
                          <li key={l.id} className="text-xs">
                            <span className="font-medium text-ink">{l.title}</span>
                            <span className="text-ink-3"> · {linkTypeLabel(l.type)}</span>
                            {l.status === 'broken' && <Badge tone="red" className="ml-1">Broken</Badge>}
                            {!l.isActive && <Badge tone="slate" className="ml-1">Hidden</Badge>}
                            {l.sourcePageUrl && (
                              <a href={l.sourcePageUrl} target="_blank" rel="noreferrer noopener" className="block truncate text-navy hover:underline" title="The official page it was found on">
                                from {l.sourcePageUrl.replace(/^https?:\/\//, '')}
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-xs text-ink-4">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap text-ink-3">{row.lastRunAt ? formatDateTime(row.lastRunAt) : 'Never'}</td>
                  <td className="px-4 py-3 text-right">
                    {row.court?.id && (
                      <Button variant="secondary" icon={running === row.court.id ? undefined : RotateCw} className="px-3 py-1.5 text-xs whitespace-nowrap" disabled={Boolean(running)} onClick={() => run(row)}>
                        {running === row.court.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {running === row.court.id ? 'Searching… (up to a minute)' : 'Search again'}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ Page ------------------------------ */

const STATUS_OPTIONS = [
  { value: 'active', label: 'Shown in the app' },
  { value: 'broken', label: 'Broken' },
  { value: 'hidden', label: 'Hidden by an admin' },
];

export default function CourtLiveStreams() {
  const dispatch = useDispatch();
  const roles = useSelector(selectRoles);
  const canEdit = canAccess(roles, ['Moderator']); // verifiers can look but not change
  const [tab, setTab] = useState('links');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [stateName, setStateName] = useState('');
  const [states, setStates] = useState([]);
  const [editing, setEditing] = useState(null); // { link?, court? }
  const [removing, setRemoving] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const dq = useDebounced(q.trim());

  const query = useMemo(() => compact({ q: dq.length >= 2 ? dq.slice(0, 100) : '', type, status, state: stateName }), [dq, type, status, stateName]);
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = toList(await adminApi.listLiveStreamCourts(query)).items;
      setRows(items);
      setStates((prev) => [...new Set([...prev, ...items.map((r) => r.court.state).filter(Boolean)])].sort());
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [query]);

  const saved = (message) => {
    dispatch(addToast({ tone: 'success', message }));
    load();
  };

  const toggle = async (l) => {
    setBusyId(l.id);
    try {
      const show = l.status === 'hidden';
      await adminApi.updateCourtLiveStream(l.id, { isActive: show });
      saved(show ? 'Shown in the app again.' : 'Hidden from the app.');
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(toErrorPayload(e)) }));
    } finally {
      setBusyId(null);
    }
  };

  const totals = useMemo(() => {
    const links = (rows || []).flatMap(allLinks);
    return {
      courts: rows?.length ?? 0,
      shown: links.filter((l) => l.status === 'active').length,
      broken: links.filter((l) => l.status === 'broken').length,
      hidden: links.filter((l) => l.status === 'hidden').length,
      empty: (rows || []).filter((r) => !allLinks(r).length).length,
    };
  }, [rows]);
  const filtered = Boolean(query.q || type || status || stateName);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Court live streams"
        subtitle="Official court links shown in the app: live streams, video-hearing (VC) links and live display boards. Any signed-in app user can see them."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={loading}>Refresh</Button>
            {canEdit && <Button icon={Plus} onClick={() => setEditing({})}>Add a link</Button>}
          </>
        }
      />

      <p className="flex items-start gap-2.5 rounded-xl bg-navy-soft/60 px-4 py-3 text-sm text-ink-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        <span>
          Each court shows its links in the same order as the app: <span className="font-medium text-ink">Watch live</span>,{' '}
          <span className="font-medium text-ink">Join hearing (VC)</span>, <span className="font-medium text-ink">Live case status</span>. Links marked
          “Shown” are exactly what the app shows. A link found automatically that fails 2 checks in a row becomes “Broken” and is hidden.
          {!canEdit && ' You can view these links; a moderator or Super Admin can change them.'}
        </span>
      </p>

      <Panel>
        <Tabs
          tabs={[
            { value: 'links', label: 'Courts and links' },
            ...(canEdit ? [{ value: 'discovery', label: 'Website search' }] : []),
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'discovery' ? (
          <DiscoveryTab onChanged={load} />
        ) : (
          <div className="space-y-4 p-4">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
                <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 100))} placeholder="Court name (2+ letters)" className={cn(inputClass, 'pl-9')} />
              </div>
              <Select aria-label="Type" value={type} onChange={setType} emptyLabel="All types of link" options={LINK_TYPES} />
              <Select aria-label="Status" value={status} onChange={setStatus} emptyLabel="Any status" options={STATUS_OPTIONS} />
              <Select aria-label="State" value={stateName} onChange={setStateName} emptyLabel="All states" options={states} searchable />
            </div>

            {rows && (
              <p className="text-xs text-ink-3">
                {totals.courts} courts · {totals.shown} shown · {totals.broken} broken · {totals.hidden} hidden
                {!type && !status && totals.empty > 0 && <span className="text-amber"> · {totals.empty} searched with no links (add by hand)</span>}
              </p>
            )}

            <ErrorState error={error ? { ...error, message: courtDataErrorMessage(error) } : null} onRetry={load} />
            {loading && !rows ? (
              <p className="flex items-center gap-2 py-10 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading courts…</p>
            ) : rows && !rows.length ? (
              <p className="rounded-xl bg-surface-sunk px-4 py-10 text-center text-sm text-ink-3">
                {filtered ? 'No courts match these filters.' : 'No court links yet.'}
              </p>
            ) : (
              <div className={cn('space-y-4 transition', loading && 'opacity-60')}>
                {(rows || []).map((row) => (
                  <CourtCard
                    key={row.court.id}
                    row={row}
                    typeFilter={type}
                    canEdit={canEdit}
                    busyId={busyId}
                    onAdd={(court) => setEditing({ court })}
                    onEdit={(link, court) => setEditing({ link, court })}
                    onToggle={toggle}
                    onRemove={setRemoving}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </Panel>

      {editing && <StreamForm link={editing.link} court={editing.court} onClose={() => setEditing(null)} onSaved={saved} />}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this link?"
        message={`“${removing?.title}” will no longer show in the app.${removing?.source === 'discovered' ? ' It was found automatically: hiding it instead keeps it hidden after later website searches.' : ''}`}
        confirmLabel="Remove link"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const l = removing;
          setRemoving(null);
          try {
            await adminApi.deleteCourtLiveStream(l.id);
            saved('Link removed.');
          } catch (e) {
            dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(toErrorPayload(e)) }));
          }
        }}
      />
    </div>
  );
}
