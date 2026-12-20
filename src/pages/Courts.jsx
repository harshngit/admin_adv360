import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ban, CircleCheck, Loader2, Pencil, Plus, RotateCw, Search, Upload } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Pagination from '../components/ui/Pagination';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import CsvImportDialog from '../components/ui/CsvImportDialog';
import {
  createCourt, fetchCourt, fetchCourtOptions, fetchCourts, importCourts, updateCourt,
} from '../store/slices/courtsSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { COURT_KINDS, humanize } from '../services/normalize';
import { compact, useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

export const STATES = ['Maharashtra', 'Goa', 'Delhi', 'Karnataka', 'Gujarat', 'Telangana', 'Tamil Nadu', 'Uttar Pradesh', 'West Bengal'];
const SATURDAY = [
  { value: 'all_working', label: 'All Saturdays working' },
  { value: 'all_closed', label: 'All Saturdays closed' },
  { value: 'second_fourth_closed', label: '2nd & 4th closed' },
  { value: 'first_third_closed', label: '1st & 3rd closed' },
  { value: 'unknown', label: 'Unknown' },
];
const LINKS = [
  ['websiteUrl', 'Website'], ['ecourtsUrl', 'eCourts page'], ['causeListUrl', 'Cause list'],
  ['displayBoardUrl', 'Display board'], ['sourceUrl', 'Source of this data'],
];
const TEXT_KEYS = ['name', 'kind', 'state', 'district', 'city', 'parentCourtId', 'address', 'pincode', 'phone', 'ecourtsCode',
  'saturdayRule', 'subordinateSaturdayRule', 'linksVerifiedAt', ...LINKS.map(([k]) => k)];

const ACTIVE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

const toForm = (c = {}) => ({
  ...Object.fromEntries(TEXT_KEYS.map((k) => [k, c[k] ?? ''])),
  linksVerifiedAt: c.linksVerifiedAt ? String(c.linksVerifiedAt).slice(0, 10) : '',
  lat: c.location?.lat ?? '',
  lng: c.location?.lng ?? '',
  isActive: c.isActive !== false,
});

function linkIssue(url) {
  if (!url) return null;
  if (!url.startsWith('https://')) return { error: 'Links must start with https://' };
  try {
    const host = new URL(url).hostname;
    if (!host.endsWith('.gov.in') && !host.endsWith('.nic.in')) return { warn: 'Not a .gov.in or .nic.in link. The API will accept it with a warning.' };
  } catch {
    return { error: 'Not a valid link.' };
  }
  return null;
}

/** Full payload for create; only changed fields (null clears) for edit. */
function buildPayload(form, original) {
  const val = (k) => (String(form[k] ?? '').trim() === '' ? null : String(form[k]).trim());
  const location = form.lat !== '' && form.lng !== '' ? { lat: Number(form.lat), lng: Number(form.lng) } : null;
  const next = {
    ...Object.fromEntries(TEXT_KEYS.map((k) => [k, val(k)])),
    location,
    isActive: form.isActive,
  };
  if (!original) return Object.fromEntries(Object.entries(next).filter(([, v]) => v !== null));
  const before = buildPayload(toForm(original), null);
  return Object.fromEntries(
    Object.entries(next).filter(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify(before[k] ?? null)),
  );
}

function CourtForm({ court: summary, onClose }) {
  const dispatch = useDispatch();
  const options = useSelector((s) => s.courts.options.items);
  const [court, setCourt] = useState(summary ? null : undefined); // full record; null while loading
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState(() => toForm());
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchCourtOptions());
  }, [dispatch]);

  // The list only has summary fields, so load the full court before editing.
  useEffect(() => {
    if (!summary) return;
    dispatch(fetchCourt(summary.id))
      .unwrap()
      .then((full) => {
        setCourt(full);
        setForm(toForm(full));
      })
      .catch(setLoadError);
  }, [dispatch, summary]);

  if (summary && !court) {
    return (
      <Modal open onClose={onClose} title={`Edit ${summary.name}`} size="lg">
        {loadError ? (
          <ErrorState error={loadError} />
        ) : (
          <p className="flex items-center gap-2 py-10 text-sm text-ink-3">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading court…
          </p>
        )}
      </Modal>
    );
  }

  const set = (k) => (v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };

  const parentOptions = options
    .filter((c) => c.id !== court?.id)
    .map((c) => ({ value: c.id, label: c.name }));
  if (form.parentCourtId && !parentOptions.some((o) => o.value === form.parentCourtId))
    parentOptions.unshift({ value: form.parentCourtId, label: `Current parent (${form.parentCourtId})` });

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    ['name', 'kind', 'state'].forEach((k) => {
      if (!String(form[k]).trim()) local[k] = 'Required.';
    });
    LINKS.forEach(([k]) => {
      const issue = linkIssue(String(form[k]).trim());
      if (issue?.error) local[k] = issue.error;
    });
    if ((form.lat === '') !== (form.lng === '')) local.lat = 'Enter both latitude and longitude, or neither.';
    setErrs(local);
    if (Object.keys(local).length) return;

    const payload = buildPayload(form, court);
    if (court && !Object.keys(payload).length) return onClose();
    setBusy(true);
    setFormError(null);
    try {
      if (court) await dispatch(updateCourt({ id: court.id, patch: payload })).unwrap();
      else await dispatch(createCourt(payload)).unwrap();
      dispatch(addToast({ message: court ? 'Court updated' : 'Court added' }));
      onClose();
    } catch (err) {
      const fe = fieldErrors(err);
      if (fe['location.lat'] || fe['location.lng']) fe.lat = fe['location.lat'] || fe['location.lng'];
      setErrs(fe);
      setFormError(err);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const f = (key, label, extra = {}) => (
    <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={court ? `Edit ${court.name}` : 'Add a court'}
      subtitle={court ? 'Only changed fields are sent. Clear a field to remove it.' : undefined}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="court-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {court ? 'Save changes' : 'Add court'}
          </Button>
        </>
      }
    >
      <form id="court-form" onSubmit={submit} noValidate className="space-y-6">
        <ErrorState error={formError} />

        <section className="grid gap-4 sm:grid-cols-2">
          {f('name', 'Court name', { required: true, full: true, placeholder: 'District and Sessions Court, Pune' })}
          {f('kind', 'Kind', { type: 'select', required: true, options: COURT_KINDS.map((k) => ({ value: k, label: humanize(k) })) })}
          {f('parentCourtId', 'Parent court', { type: 'select', options: parentOptions, emptyLabel: 'None' })}
          {f('state', 'State', { required: true, list: STATES })}
          {f('district', 'District')}
          {f('city', 'City')}
          {f('pincode', 'PIN code')}
          {f('address', 'Address', { full: true })}
          {f('phone', 'Phone', { type: 'tel' })}
          {f('ecourtsCode', 'eCourts code')}
        </section>

        <section>
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-ink-3 uppercase">Links</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {LINKS.map(([k, label]) => {
              const issue = linkIssue(String(form[k]).trim());
              return (
                <div key={k}>
                  {f(k, label, { type: 'url', placeholder: 'https://' })}
                  {!errs[k] && issue?.warn && <p className="mt-1 text-xs text-amber">{issue.warn}</p>}
                </div>
              );
            })}
            {f('linksVerifiedAt', 'Links last verified', { type: 'date' })}
          </div>
        </section>

        <section>
          <h3 className="mb-1 text-xs font-semibold tracking-wider text-ink-3 uppercase">Saturdays</h3>
          <p className="mb-3 text-xs text-ink-3">Set these on High Court rows. Benches follow the High Court's own rule.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {f('saturdayRule', "This court's Saturdays", { type: 'select', options: SATURDAY, emptyLabel: 'Not set' })}
            {f('subordinateSaturdayRule', 'District courts under it', { type: 'select', options: SATURDAY, emptyLabel: 'Not set' })}
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-ink-3 uppercase">Map location</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {f('lat', 'Latitude', { type: 'number', step: 'any', placeholder: '18.528' })}
            {f('lng', 'Longitude', { type: 'number', step: 'any', placeholder: '73.8507' })}
          </div>
        </section>

        <label className="flex items-center gap-2.5 text-sm text-ink-2">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive')(e.target.checked)} className="h-4 w-4 accent-navy" />
          Active (shown in the app)
        </label>
      </form>
    </Modal>
  );
}

export default function Courts() {
  const dispatch = useDispatch();
  const { items, status, error, params } = useSelector((s) => s.courts);
  const [q, setQ] = useState(params.q || '');
  const [state, setState] = useState(params.state || '');
  const [active, setActive] = useState(params.active || 'all');
  const [editing, setEditing] = useState(null); // court | 'new'
  const [importing, setImporting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const dq = useDebounced(q.trim());

  const query = useMemo(() => compact({ q: dq, state, active, limit: 50 }), [dq, state, active]);
  const load = () => dispatch(fetchCourts(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  // New filters mean a new result set, so go back to the first page.
  useEffect(() => {
    setPage(1);
  }, [query]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, totalPages);
  const pageRows = items.slice((current - 1) * pageSize, current * pageSize);

  const toggleActive = async (c) => {
    try {
      await dispatch(updateCourt({ id: c.id, patch: { isActive: !c.isActive } })).unwrap();
      dispatch(addToast({ message: `${c.name} ${c.isActive ? 'deactivated' : 'activated'}` }));
    } catch (e) {
      dispatch(addToast({ message: e.message, tone: 'error' }));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Court',
      render: (r) => (
        <div className="min-w-0">
          <p className="max-w-[18rem] truncate font-medium text-ink" title={r.name}>{r.name}</p>
          {r.city && <p className="max-w-[18rem] truncate text-xs text-ink-3" title={r.city}>{r.city}</p>}
        </div>
      ),
    },
    { key: 'kind', label: 'Kind', hideBelow: 'xl', render: (r) => humanize(r.kind) || '—' },
    {
      key: 'state',
      label: 'Location',
      render: (r) => (
        <span className="block max-w-[11rem] truncate" title={[r.district, r.state].filter(Boolean).join(', ')}>
          {[r.district, r.state].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'highCourtName',
      label: 'High Court',
      hideBelow: 'lg',
      render: (r) => (
        <span className="block max-w-[12rem] truncate" title={r.highCourtName || undefined}>
          {r.highCourtName || <span className="text-ink-4">—</span>}
        </span>
      ),
    },
    { key: 'isActive', label: 'Status', render: (r) => <Badge tone={r.isActive ? 'green' : 'slate'}>{r.isActive ? 'Active' : 'Inactive'}</Badge> },
  ];

  return (
    <div>
      <PageHeader
        title="Courts"
        subtitle="The court directory used by the case diary, advocate search and holiday calendar."
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => setImporting(true)}>Import CSV</Button>
            <Button icon={Plus} onClick={() => setEditing('new')}>Add court</Button>
          </>
        }
      />

      <Panel>
        <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-line px-4 pt-3">
          {ACTIVE_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setActive(t.value)}
              className={cn(
                '-mb-px border-b-2 px-3 pb-3 text-sm font-medium whitespace-nowrap transition',
                active === t.value ? 'border-navy text-navy' : 'border-transparent text-ink-3 hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search court names…" className={cn(inputClass, 'pl-9')} />
          </div>
          <div className="sm:w-48">
            <Select aria-label="State" value={state} onChange={setState} emptyLabel="All states" options={STATES} />
          </div>
          <Button variant="ghost" icon={RotateCw} onClick={load} className="sm:ml-auto">Refresh</Button>
        </div>

        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />

        <DataTable
          columns={columns}
          rows={pageRows}
          loading={status === 'loading'}
          onRowClick={setEditing}
          rowMenu={(r) => [
            { label: 'Edit', icon: Pencil, onClick: () => setEditing(r) },
            r.isActive
              ? { label: 'Deactivate', icon: Ban, tone: 'danger', onClick: () => toggleActive(r) }
              : { label: 'Activate', icon: CircleCheck, tone: 'success', onClick: () => toggleActive(r) },
          ]}
          emptyText="No courts match these filters"
        />
        <Pagination
          page={current}
          pageSize={pageSize}
          total={items.length}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
        />
      </Panel>

      {editing && <CourtForm court={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

      <CsvImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        title="Import courts"
        help="One court per row with a header row. A blank cell leaves that field unchanged; NULL clears it. Any row error means nothing is saved."
        runImport={(arg) => dispatch(importCourts(arg)).unwrap()}
        onApplied={() => {
          dispatch(addToast({ message: 'Courts imported' }));
          load();
        }}
      />
    </div>
  );
}
