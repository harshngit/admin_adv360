import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, ExternalLink, Loader2, Pencil, Plus, RotateCw, ShieldCheck, Trash2, Video } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { errorClass, inputClass } from '../components/ui/FormField';
import { CourtPicker } from '../components/CourtPicker';
import { createStream, deleteStream, fetchMoreStreams, fetchStreams, updateStream } from '../store/slices/courtDataSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { STREAM_KIND, courtDataErrorMessage, isYoutube, streamUrlProblem } from '../config/courtData';
import { compact } from '../utils/hooks';
import { cn, formatDate } from '../utils/helpers';

/** Court names for the court ids in the list (the list only sends courtId). */
function useCourtNames(ids) {
  const [names, setNames] = useState({});
  const key = [...new Set(ids)].sort().join(',');
  useEffect(() => {
    const missing = key.split(',').filter((id) => id && !(id in names));
    if (!missing.length) return;
    Promise.all(missing.map((id) => adminApi.getCourt(id).then((c) => [id, c]).catch(() => [id, null]))).then((pairs) =>
      setNames((prev) => ({ ...prev, ...Object.fromEntries(pairs.map(([id, c]) => [id, c ? { id, name: c.name, district: c.district, state: c.state } : { id, name: 'Unknown court' }])) })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return names;
}

function Field({ label, hint, error, children }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      {children}
      {error ? <p className="mt-1 text-xs text-oxblood">{error}</p> : hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/** Add or edit a link. The court is chosen when adding and can't change afterwards. */
function StreamForm({ stream, court: presetCourt, courtName, onClose }) {
  const dispatch = useDispatch();
  const [court, setCourt] = useState(presetCourt ?? null);
  const [title, setTitle] = useState(stream?.title ?? '');
  const [url, setUrl] = useState(stream?.url ?? '');
  const [official, setOfficial] = useState(stream?.kind === 'youtube');
  const [sortOrder, setSortOrder] = useState(String(stream?.sortOrder ?? 0));
  const [isActive, setIsActive] = useState(stream?.isActive ?? true);
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const youtube = isYoutube(url);

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!stream && !court) local.courtId = 'Choose the court.';
    if (!title.trim()) local.title = 'Give the link a name, e.g. “Court hall 1 live”.';
    else if (title.trim().length > 120) local.title = 'At most 120 characters.';
    const problem = streamUrlProblem(url.trim(), official);
    if (problem) local.url = problem;
    const order = Number(sortOrder);
    if (!Number.isInteger(order) || order < 0 || order > 1000) local.sortOrder = 'A whole number from 0 to 1000.';
    setErrs(local);
    if (Object.keys(local).length) return;

    const all = { title: title.trim(), url: url.trim(), sortOrder: order, isActive, ...(youtube ? { officialYoutube: official } : {}) };
    let body = all;
    if (stream) {
      // Send only what changed. A changed YouTube link needs the confirmation again.
      body = Object.fromEntries(Object.entries(all).filter(([k, v]) => k !== 'officialYoutube' && v !== stream[k]));
      if (youtube && body.url) body.officialYoutube = official;
      if (!Object.keys(body).length) return onClose();
    }
    setBusy(true);
    setError(null);
    try {
      if (stream) await dispatch(updateStream({ id: stream.id, patch: body })).unwrap();
      else await dispatch(createStream({ courtId: court.id, ...body })).unwrap();
      dispatch(addToast({ tone: 'success', message: stream ? 'Link saved.' : `Live-stream link added to ${court.name}.` }));
      onClose();
    } catch (err) {
      setErrs(fieldErrors(err));
      setError({ ...err, message: err.fields?.length ? 'Please check the marked fields.' : courtDataErrorMessage(err) });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={stream ? 'Edit live-stream link' : 'Add a live-stream link'}
      subtitle="Only official links: a .gov.in or .nic.in website, or the court’s own YouTube channel."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="stream-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {stream ? 'Save' : 'Add link'}
          </Button>
        </>
      }
    >
      <form id="stream-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={error} />
        <Field label="Court" error={errs.courtId}>
          {stream ? (
            <p className="rounded-lg bg-surface-sunk px-3 py-2 text-sm text-ink-2">{courtName || 'Court'}</p>
          ) : (
            <CourtPicker value={court} onChange={setCourt} invalid={Boolean(errs.courtId)} />
          )}
        </Field>
        <Field label="Name" hint="Shown to people in the app, e.g. “Court hall 1 live” or “Chief Justice’s court”." error={errs.title}>
          <input value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="Court hall 1 live" className={cn(inputClass, errs.title && errorClass)} />
        </Field>
        <Field label="Link" hint="Paste the full address from the court’s official website or YouTube channel." error={errs.url}>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…gov.in/live" className={cn(inputClass, errs.url && errorClass)} />
        </Field>
        {youtube && (
          <label className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm', errs.url && !official ? 'border-oxblood/50' : 'border-line')}>
            <input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            <span>
              <span className="font-medium text-ink">This is the court’s official YouTube channel.</span>
              <span className="block text-xs text-ink-3">YouTube links are allowed only for the court’s own channel. Check it is linked from the court’s official website.</span>
            </span>
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Order" hint="Lower numbers show first for this court." error={errs.sortOrder}>
            <input type="number" min="0" max="1000" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={cn(inputClass, errs.sortOrder && errorClass)} />
          </Field>
          <label className="flex items-start gap-3 pt-7 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            <span>
              <span className="font-medium text-ink">Show in the app</span>
              <span className="block text-xs text-ink-3">Untick to hide it for now.</span>
            </span>
          </label>
        </div>
      </form>
    </Modal>
  );
}

export default function CourtLiveStreams() {
  const dispatch = useDispatch();
  const { items, nextCursor, status, moreStatus, error } = useSelector((s) => s.courtLiveStreams);
  const [courtFilter, setCourtFilter] = useState(null);
  const [editing, setEditing] = useState(null); // stream | 'new'
  const [removing, setRemoving] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const names = useCourtNames(items.map((s) => s.courtId));

  const query = useMemo(() => compact({ courtId: courtFilter?.id, limit: 50 }), [courtFilter]);
  const load = () => dispatch(fetchStreams(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const toggle = async (s) => {
    setBusyId(s.id);
    try {
      await dispatch(updateStream({ id: s.id, patch: { isActive: !s.isActive } })).unwrap();
      dispatch(addToast({ tone: 'success', message: s.isActive ? 'Hidden from the app.' : 'Shown in the app.' }));
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(e) }));
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Link',
      render: (s) => (
        <div className="max-w-[22rem]">
          <p className="flex items-center gap-1.5 font-medium text-ink">
            {busyId === s.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-3" />}
            <span className="truncate">{s.title}</span>
          </p>
          <a
            href={s.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex max-w-full items-center gap-1 truncate text-xs text-navy hover:underline"
          >
            <span className="truncate">{s.url.replace(/^https:\/\//, '')}</span> <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>
      ),
    },
    {
      key: 'court',
      label: 'Court',
      render: (s) => {
        const c = names[s.courtId];
        return c ? (
          <div className="max-w-[16rem]">
            <p className="truncate text-ink">{c.name}</p>
            <p className="truncate text-xs text-ink-3">{[c.district, c.state].filter(Boolean).join(', ')}</p>
          </div>
        ) : (
          <span className="text-ink-4">…</span>
        );
      },
    },
    {
      key: 'kind',
      label: 'Type',
      render: (s) => {
        const k = STREAM_KIND[s.kind] || { short: s.kind, tone: 'slate', label: s.kind };
        return <span title={k.label}><Badge tone={k.tone} dot={false}>{k.short}</Badge></span>;
      },
    },
    { key: 'sortOrder', label: 'Order', hideBelow: 'xl', render: (s) => <span className="text-ink-3">{s.sortOrder}</span> },
    { key: 'isActive', label: 'In the app', render: (s) => <Badge tone={s.isActive ? 'green' : 'slate'}>{s.isActive ? 'Shown' : 'Hidden'}</Badge> },
    { key: 'updatedAt', label: 'Updated', hideBelow: 'xl', render: (s) => <span className="text-ink-3">{formatDate(s.updatedAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Court live streams"
        subtitle="Official live-stream links for courts, shown in the app. Only official links are accepted."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>
            <Button icon={Plus} onClick={() => setEditing('new')}>Add a link</Button>
          </>
        }
      />
      <p className="mb-4 flex items-start gap-2.5 rounded-xl bg-navy-soft/60 px-4 py-3 text-sm text-ink-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        <span>
          Allowed: <span className="font-medium text-ink">https</span> links on a <span className="font-medium text-ink">.gov.in</span> or <span className="font-medium text-ink">.nic.in</span> website,
          or the court’s <span className="font-medium text-ink">official YouTube channel</span> (you confirm it when adding). Anything else is refused.
        </span>
      </p>
      <Panel>
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="sm:w-96">
            <CourtPicker value={courtFilter} onChange={setCourtFilter} placeholder="Show links for one court…" />
          </div>
          {courtFilter && <p className="text-xs text-ink-3 sm:ml-2">Showing only {courtFilter.name}. Clear it to see every court.</p>}
        </div>
        <ErrorState error={status === 'failed' ? { ...error, message: courtDataErrorMessage(error) } : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={setEditing}
          rowMenu={(s) => [
            { label: 'Edit', icon: Pencil, onClick: () => setEditing(s) },
            { label: s.isActive ? 'Hide from the app' : 'Show in the app', icon: s.isActive ? EyeOff : Eye, onClick: () => toggle(s) },
            { divider: true },
            { label: 'Remove', icon: Trash2, tone: 'danger', onClick: () => setRemoving(s) },
          ]}
          emptyText={courtFilter ? 'No live-stream links for this court yet' : 'No live-stream links yet'}
        />
        {!items.length && status === 'succeeded' && (
          <div className="flex justify-center pb-6">
            <Button variant="secondary" icon={Video} onClick={() => setEditing('new')}>Add the first link</Button>
          </div>
        )}
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreStreams())} noun="links" />
      </Panel>

      {editing && (
        <StreamForm
          stream={editing === 'new' ? null : editing}
          court={editing === 'new' ? courtFilter : null}
          courtName={editing !== 'new' ? names[editing.courtId]?.name : null}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this link?"
        message={`“${removing?.title}” will no longer show in the app.`}
        confirmLabel="Remove link"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const s = removing;
          setRemoving(null);
          try {
            await dispatch(deleteStream(s.id)).unwrap();
            dispatch(addToast({ tone: 'success', message: 'Link removed.' }));
          } catch (e) {
            dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(e) }));
          }
        }}
      />
    </div>
  );
}
