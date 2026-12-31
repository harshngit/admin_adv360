import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2, Mail, MapPin, Phone, RotateCw, Search, ShieldCheck, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { DetailList, ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Tabs from '../components/ui/Tabs';
import { errorClass, inputClass } from '../components/ui/FormField';
import { Segmented } from '../components/ui/FormSteps';
import { fetchContacts, fetchMoreContacts, updateContact } from '../store/slices/contactSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { formatIstDateTime } from '../config/coupons';
import { CONTACT_STATUS, CONTACT_STATUSES, NOTE_MAX, SENDER_TYPE, websiteErrorMessage } from '../config/website';
import { compact, useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

const TABS = [{ value: '', label: 'All' }, ...CONTACT_STATUSES.map((s) => ({ value: s, label: CONTACT_STATUS[s].label }))];

function StatusBadge({ status }) {
  const s = CONTACT_STATUS[status] || { label: status, tone: 'slate' };
  return <span title={s.help}><Badge tone={s.tone}>{s.label}</Badge></span>;
}

/** One message: full text, contact details, status and an internal note. */
function MessageDialog({ id, onClose }) {
  const dispatch = useDispatch();
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const fill = (m) => {
    setMsg(m);
    setStatus(m.status);
    setNote(m.internalNote || '');
  };
  useEffect(() => {
    adminApi.getContactSubmission(id).then(fill).catch((e) => setError(toErrorPayload(e)));
  }, [id]);

  const changed = msg && (status !== msg.status || note.trim() !== (msg.internalNote || ''));

  const save = async (patchOverride) => {
    const patch = patchOverride || {
      ...(status !== msg.status ? { status } : {}),
      ...(note.trim() !== (msg.internalNote || '') ? { internalNote: note.trim() } : {}),
    };
    if (patch.internalNote !== undefined && patch.internalNote.length > NOTE_MAX) {
      setErrs({ internalNote: `Keep the note to ${NOTE_MAX.toLocaleString('en-IN')} characters or fewer.` });
      return;
    }
    if (!Object.keys(patch).length) return;
    setBusy(true);
    setErrs({});
    try {
      const updated = await dispatch(updateContact({ id, patch })).unwrap();
      fill(updated);
      dispatch(addToast({ tone: 'success', message: patch.status ? `Marked as ${CONTACT_STATUS[patch.status].label.toLowerCase()}.` : 'Note saved.' }));
    } catch (e) {
      setErrs(fieldErrors(e));
      dispatch(addToast({ tone: 'error', message: websiteErrorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={msg ? `Message from ${msg.name}` : 'Message'}
      subtitle={msg ? `Received ${formatIstDateTime(msg.createdAt)}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {msg && (
            <Button onClick={() => save()} disabled={busy || !changed}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          )}
        </>
      }
    >
      {error ? (
        <ErrorState error={{ ...error, message: websiteErrorMessage(error) }} />
      ) : !msg ? (
        <p className="flex items-center gap-2 py-10 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading message…</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={msg.status} />
            <Badge tone={msg.senderType === 'advocate' ? 'brass' : 'slate'} dot={false}>{SENDER_TYPE[msg.senderType] || msg.senderType}</Badge>
          </div>

          <div className="rounded-xl border border-line bg-surface-sunk/40 p-4">
            <p className="text-sm leading-6 whitespace-pre-wrap text-ink">{msg.message}</p>
          </div>

          {/* Contact: tap to call or email */}
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${msg.phone}`} className="inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-sm text-ink-2 transition hover:bg-surface-sunk">
              <Phone className="h-4 w-4 text-ink-3" /> {msg.phone}
            </a>
            {msg.email && (
              <a href={`mailto:${msg.email}`} className="inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-sm text-ink-2 transition hover:bg-surface-sunk">
                <Mail className="h-4 w-4 text-ink-3" /> {msg.email}
              </a>
            )}
            {msg.city && (
              <span className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-3"><MapPin className="h-4 w-4" /> {msg.city}</span>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">Status</p>
            <Segmented label="Status" value={status} onChange={setStatus} options={CONTACT_STATUSES.map((s) => ({ value: s, label: CONTACT_STATUS[s].label }))} />
            <p className="mt-1 text-xs text-ink-3">{CONTACT_STATUS[status]?.help}</p>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="contact-note" className="text-sm font-medium text-ink-2">Internal note</label>
              <span className={cn('text-xs', note.length > NOTE_MAX ? 'text-oxblood' : 'text-ink-3')}>{note.length} / {NOTE_MAX.toLocaleString('en-IN')}</span>
            </div>
            <textarea
              id="contact-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Only admins see this, e.g. “Called back on 30 Dec”"
              className={cn(inputClass, errs.internalNote && errorClass)}
            />
            {errs.internalNote && <p className="mt-1 text-xs text-oxblood">{errs.internalNote}</p>}
          </div>

          <DetailList
            items={[
              ['Agreed to be contacted', formatIstDateTime(msg.consentAt)],
              ['Last handled', msg.handledBy ? `${msg.handledBy.name} · ${formatIstDateTime(msg.handledAt)}` : 'Not yet'],
              msg.userAgent && ['Sent from', msg.userAgent, { full: true, mono: true }],
            ]}
          />
          <p className="flex items-center gap-1.5 text-xs text-ink-3">
            <ShieldCheck className="h-3.5 w-3.5" /> Every change is recorded in the audit log. Spam is deleted after 30 days, other messages after 24 months.
          </p>
        </div>
      )}
    </Modal>
  );
}

export default function ContactInbox() {
  const dispatch = useDispatch();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.contacts);
  const [tab, setTab] = useState(params.status || '');
  const [q, setQ] = useState(params.q || '');
  const [from, setFrom] = useState(params.from || '');
  const [to, setTo] = useState(params.to || '');
  const [openId, setOpenId] = useState(null);
  const dq = useDebounced(q.trim());

  const query = useMemo(() => compact({ status: tab, q: dq.slice(0, 100), from, to, limit: 20 }), [tab, dq, from, to]);
  const load = () => dispatch(fetchContacts(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const filtered = Boolean(dq || from || to);
  const columns = [
    { key: 'createdAt', label: 'Received', render: (c) => <span className="whitespace-nowrap text-ink-2">{formatIstDateTime(c.createdAt)}</span> },
    {
      key: 'name',
      label: 'From',
      render: (c) => (
        <div className="max-w-[14rem]">
          <p className={cn('truncate text-ink', c.status === 'new' && 'font-semibold')}>{c.name}</p>
          <p className="text-xs text-ink-3">{SENDER_TYPE[c.senderType] || c.senderType}{c.city ? ` · ${c.city}` : ''}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      hideBelow: 'lg',
      render: (c) => (
        <div className="text-xs text-ink-2">
          <p className="whitespace-nowrap">{c.phone}</p>
          {c.email && <p className="max-w-[12rem] truncate text-ink-3">{c.email}</p>}
        </div>
      ),
    },
    {
      key: 'messagePreview',
      label: 'Message',
      render: (c) => <p className={cn('line-clamp-2 max-w-md text-sm', c.status === 'new' ? 'text-ink' : 'text-ink-3')}>{c.messagePreview}</p>,
    },
    { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Contact messages"
        subtitle="Messages sent through the contact form on the website. Open one to read it, call or email back, and mark it replied."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="flex flex-col gap-2 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 100))} placeholder="Name, email or mobile number" className={cn(inputClass, 'pl-9')} />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-3">
            From
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={cn(inputClass, 'w-40')} aria-label="From date" />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-3">
            to
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={cn(inputClass, 'w-40')} aria-label="To date (included)" />
          </label>
          {filtered && (
            <Button variant="ghost" icon={X} onClick={() => { setQ(''); setFrom(''); setTo(''); }}>Clear</Button>
          )}
        </div>
        <ErrorState error={status === 'failed' ? { ...error, message: websiteErrorMessage(error) } : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(c) => setOpenId(c.id)}
          emptyText={tab || filtered ? 'No messages match these filters' : 'No messages yet. They appear here when someone uses the website’s contact form.'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreContacts())} noun="messages" />
      </Panel>
      <p className="mt-3 text-xs text-ink-3">Dates are in India time. A new message also shows in your notifications.</p>

      {openId && <MessageDialog id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
