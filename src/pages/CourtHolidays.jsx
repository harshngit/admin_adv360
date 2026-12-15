import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ExternalLink, Loader2, Plus, RotateCw, Trash2, Upload } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FormField, { inputClass } from '../components/ui/FormField';
import CsvImportDialog from '../components/ui/CsvImportDialog';
import { createHoliday, deleteHoliday, fetchHolidays, importHolidays } from '../store/slices/holidaysSlice';
import { fetchCourtOptions } from '../store/slices/courtsSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { humanize } from '../services/normalize';
import { compact } from '../utils/hooks';
import { cn, formatDate } from '../utils/helpers';
import { STATES } from './Courts';

const THIS_YEAR = new Date().getFullYear();
const YEARS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1, THIS_YEAR + 2];
const APPLIES = [
  { value: 'all', label: 'All courts' },
  { value: 'high_court', label: 'High Court only' },
  { value: 'subordinate', label: 'Subordinate courts only' },
];
const EMPTY = { date: '', endDate: '', name: '', kind: 'holiday', scope: 'state', state: 'Maharashtra', courtId: '', appliesTo: 'all', filingOpen: false, sourceUrl: '' };

function HolidayForm({ onClose }) {
  const dispatch = useDispatch();
  const courts = useSelector((s) => s.courts.options.items);
  const [form, setForm] = useState(EMPTY);
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (form.scope === 'court') dispatch(fetchCourtOptions());
  }, [dispatch, form.scope]);

  const set = (k) => (v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.date) local.date = 'Required.';
    if (!form.name.trim()) local.name = 'Required.';
    if (form.endDate && form.date && form.endDate < form.date) local.endDate = 'Must be on or after the start date.';
    if (form.scope === 'state' && !form.state) local.state = 'Required for a state holiday.';
    if (form.scope === 'court' && !form.courtId) local.courtId = 'Pick a court.';
    if (form.sourceUrl && !form.sourceUrl.startsWith('https://')) local.sourceUrl = 'Links must start with https://';
    setErrs(local);
    if (Object.keys(local).length) return;

    const body = compact({
      date: form.date,
      endDate: form.endDate,
      name: form.name.trim(),
      kind: form.kind,
      scope: form.scope,
      state: form.scope === 'state' ? form.state : undefined,
      courtId: form.scope === 'court' ? form.courtId : undefined,
      appliesTo: form.appliesTo,
      filingOpen: form.kind === 'vacation' ? form.filingOpen : undefined,
      sourceUrl: form.sourceUrl.trim(),
    });
    setBusy(true);
    setFormError(null);
    try {
      await dispatch(createHoliday(body)).unwrap();
      dispatch(addToast({ message: `${body.name} added` }));
      onClose();
    } catch (err) {
      setErrs(fieldErrors(err));
      setFormError(err);
    } finally {
      setBusy(false);
    }
  };

  const f = (key, label, extra = {}) => (
    <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Add a holiday or vacation"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="holiday-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Add
          </Button>
        </>
      }
    >
      <form id="holiday-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <ErrorState error={formError} />
        </div>
        {f('name', 'Name', { required: true, full: true, placeholder: 'Summer Vacation' })}
        {f('kind', 'Kind', { type: 'select', required: true, options: [{ value: 'holiday', label: 'Holiday' }, { value: 'vacation', label: 'Vacation' }], emptyLabel: 'Select…' })}
        {f('appliesTo', 'Applies to', { type: 'select', options: APPLIES })}
        {f('date', form.kind === 'vacation' ? 'Starts' : 'Date', { type: 'date', required: true })}
        {f('endDate', form.kind === 'vacation' ? 'Ends' : 'End date (optional)', { type: 'date', hint: 'For holidays longer than one day' })}
        {f('scope', 'Scope', { type: 'select', required: true, options: [{ value: 'national', label: 'National' }, { value: 'state', label: 'One state' }, { value: 'court', label: 'One court' }] })}
        {form.scope === 'state' && f('state', 'State', { required: true, list: STATES })}
        {form.scope === 'court' &&
          f('courtId', 'Court', { type: 'select', required: true, options: courts.map((c) => ({ value: c.id, label: c.name })) })}
        {f('sourceUrl', 'Source link', { type: 'url', full: true, placeholder: 'https://bombayhighcourt.gov.in/…' })}
        {form.kind === 'vacation' && (
          <label className="flex items-center gap-2.5 text-sm text-ink-2 sm:col-span-2">
            <input type="checkbox" checked={form.filingOpen} onChange={(e) => set('filingOpen')(e.target.checked)} className="h-4 w-4 accent-navy" />
            Filing stays open during this vacation
          </label>
        )}
      </form>
    </Modal>
  );
}

export default function CourtHolidays() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((s) => s.courtHolidays);
  const [year, setYear] = useState(THIS_YEAR + 1);
  const [state, setState] = useState('');
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const query = useMemo(() => compact({ from: `${year}-01-01`, to: `${year}-12-31`, state }), [year, state]);
  const load = () => dispatch(fetchHolidays(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const remove = async () => {
    const h = deleting;
    setDeleting(null);
    try {
      await dispatch(deleteHoliday(h.id)).unwrap();
      dispatch(addToast({ message: `${h.name} deleted` }));
    } catch (e) {
      dispatch(addToast({ message: e.message, tone: 'error' }));
    }
  };

  const columns = [
    {
      key: 'date',
      label: 'Date',
      render: (r) => (
        <span className="font-medium text-ink">
          {formatDate(r.date)}
          {r.endDate && r.endDate !== r.date && <span className="text-ink-3"> – {formatDate(r.endDate)}</span>}
        </span>
      ),
    },
    { key: 'name', label: 'Name', render: (r) => <span className="text-ink">{r.name}</span> },
    {
      key: 'kind',
      label: 'Kind',
      render: (r) => (
        <span className="flex items-center gap-1.5">
          <Badge tone={r.kind === 'vacation' ? 'blue' : 'slate'} dot={false}>{humanize(r.kind)}</Badge>
          {r.kind === 'vacation' && r.filingOpen && <span className="text-xs text-ink-3">filing open</span>}
        </span>
      ),
    },
    { key: 'scope', label: 'Where', render: (r) => (r.scope === 'state' ? r.state : r.scope === 'court' ? r.courtName || r.court?.name || r.courtId : humanize(r.scope)) },
    { key: 'appliesTo', label: 'Applies to', render: (r) => APPLIES.find((a) => a.value === r.appliesTo)?.label || humanize(r.appliesTo) || '—' },
    {
      key: 'sourceUrl',
      label: 'Source',
      render: (r) =>
        r.sourceUrl ? (
          <a href={r.sourceUrl} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-navy hover:underline">
            Link <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-ink-4">—</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Court holidays"
        subtitle="Holidays and vacations. These feed the limitation calculator and the case diary."
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => setImporting(true)}>Import CSV</Button>
            <Button icon={Plus} onClick={() => setAdding(true)}>Add holiday</Button>
          </>
        }
      />

      <Panel>
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-lg bg-surface-sunk p-1">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition',
                  year === y ? 'bg-surface text-navy shadow-card' : 'text-ink-3 hover:text-ink',
                )}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="sm:w-48">
            <Select aria-label="State" value={state} onChange={setState} emptyLabel="All states" options={STATES} />
          </div>
          <span className="text-sm text-ink-3 sm:ml-auto">{status === 'succeeded' && `${items.length} in ${year}`}</span>
          <Button variant="ghost" icon={RotateCw} onClick={load}>Refresh</Button>
        </div>

        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="m-4" />

        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          rowMenu={(r) => [{ label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => setDeleting(r) }]}
          emptyText={`No holidays recorded for ${year}${state ? ` in ${state}` : ''}`}
        />
      </Panel>

      {adding && <HolidayForm onClose={() => setAdding(false)} />}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete this holiday?"
        message={`${deleting?.name} on ${formatDate(deleting?.date)} will be removed from every calendar that uses it.`}
      />

      <CsvImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        title="Import court holidays"
        help="One holiday per row with a header row (date, name, kind, scope, state, appliesTo…). Dates as YYYY-MM-DD. Any row error means nothing is saved."
        runImport={(arg) => dispatch(importHolidays(arg)).unwrap()}
        onApplied={() => {
          dispatch(addToast({ message: 'Holidays imported' }));
          load();
        }}
      />
    </div>
  );
}
