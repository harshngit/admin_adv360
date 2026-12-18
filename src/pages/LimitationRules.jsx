import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ban, CircleCheck, Loader2, Pencil, Plus, RotateCw, Search, Upload } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import CsvImportDialog from '../components/ui/CsvImportDialog';
import {
  approveLimitationRule, createLimitationRule, fetchLimitationRules, fetchMoreLimitationRules, importLimitationRules, updateLimitationRule,
} from '../store/slices/limitationRulesSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { compact, useDebounced } from '../utils/hooks';
import { cn, formatDate } from '../utils/helpers';

const TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'approved', label: 'Approved' },
];
const UNITS = [
  { value: 'days', label: 'Days' },
  { value: 'months', label: 'Months' },
  { value: 'years', label: 'Years' },
];
const RESETS_APPROVAL = ['days', 'months', 'years', 'startEvent', 'copyTimeExcludable'];

/** period { days, months } → amount + unit (12-month multiples shown as years). */
function periodOf(rule) {
  const p = rule?.period || {};
  if (p.days) return { amount: String(p.days), unit: 'days' };
  if (p.months && p.months % 12 === 0) return { amount: String(p.months / 12), unit: 'years' };
  if (p.months) return { amount: String(p.months), unit: 'months' };
  return { amount: '', unit: 'years' };
}

const toForm = (r) => ({
  code: r?.code ?? '',
  title: r?.title ?? '',
  statuteRef: r?.statuteRef ?? '',
  ...periodOf(r),
  startEvent: r?.startEvent ?? '',
  copyTimeExcludable: r?.copyTimeExcludable ?? false,
  notes: r?.notes ?? '',
  source: r?.source ?? '',
  isActive: r?.isActive ?? true,
});

/** Exactly one of days / months / years. */
const periodPayload = (f) => {
  const n = Number(f.amount);
  return { days: f.unit === 'days' ? n : null, months: f.unit === 'months' ? n : null, years: f.unit === 'years' ? n : null };
};

function RuleForm({ rule, onClose }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => toForm(rule));
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };

  // Which fields changed (edit only), and whether that sends an approved rule back to draft.
  const original = toForm(rule);
  const periodChanged = rule && (form.amount !== original.amount || form.unit !== original.unit);
  const changed = rule
    ? Object.keys(form).filter((k) => !['amount', 'unit'].includes(k) && form[k] !== original[k])
    : [];
  const backToDraft = rule?.status === 'approved' && (periodChanged || changed.some((k) => RESETS_APPROVAL.includes(k)));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.code.trim()) local.code = 'Required.';
    if (!form.title.trim()) local.title = 'Required.';
    if (!form.statuteRef.trim()) local.statuteRef = 'Required.';
    const n = Number(form.amount);
    const maxN = { days: 36500, months: 1200, years: 100 }[form.unit];
    if (!Number.isInteger(n) || n < 1 || n > maxN) local.amount = `A whole number from 1 to ${maxN}.`;
    setErrs(local);
    if (Object.keys(local).length) return;

    const text = (v) => (v.trim() ? v.trim() : null);
    let body;
    if (!rule) {
      body = {
        code: form.code.trim().toUpperCase(), title: form.title.trim(), statuteRef: form.statuteRef.trim(), ...periodPayload(form),
        startEvent: text(form.startEvent), copyTimeExcludable: form.copyTimeExcludable, notes: text(form.notes), source: text(form.source), isActive: form.isActive,
      };
    } else {
      body = {};
      changed.forEach((k) => {
        body[k] = typeof form[k] === 'string' ? (['code', 'title', 'statuteRef'].includes(k) ? form[k].trim() : text(form[k])) : form[k];
      });
      if (body.code) body.code = body.code.toUpperCase();
      if (periodChanged) Object.assign(body, periodPayload(form));
      if (!Object.keys(body).length) return onClose();
    }
    setBusy(true);
    setError(null);
    try {
      if (rule) await dispatch(updateLimitationRule({ id: rule.id, patch: body })).unwrap();
      else await dispatch(createLimitationRule(body)).unwrap();
      dispatch(addToast({ message: rule ? (backToDraft ? 'Saved. The rule is back in draft for re-approval.' : 'Rule saved') : 'Rule added as a draft' }));
      onClose();
    } catch (err) {
      const fe = fieldErrors(err);
      if (fe.days || fe.months || fe.years) fe.amount = fe.days || fe.months || fe.years;
      setErrs(fe);
      setError(err.code === 'LIMITATION_RULE_EXISTS' ? { message: 'Another rule already uses this code.' } : err);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const f = (key, label, extra = {}) => <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />;
  return (
    <Modal
      open
      onClose={onClose}
      title={rule ? `Edit ${rule.code}` : 'Add a limitation rule'}
      subtitle={rule ? undefined : 'New rules start as drafts. The app only uses approved, active rules.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="rule-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {rule ? 'Save changes' : 'Add draft'}
          </Button>
        </>
      }
    >
      <form id="rule-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ErrorState error={error} /></div>
        {f('code', 'Code', { required: true, placeholder: 'LA-ART-113', hint: 'Saved in capitals.' })}
        {f('statuteRef', 'Statute reference', { required: true, placeholder: 'Limitation Act 1963, Art. 113' })}
        {f('title', 'Title', { required: true, full: true, placeholder: 'Any suit for which no period is provided elsewhere' })}
        <div>
          <label htmlFor="f-amount" className="mb-1.5 block text-sm font-medium text-ink-2">
            Period<span className="ml-0.5 text-oxblood">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="f-amount"
              type="number"
              min="1"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value)}
              className={cn(inputClass, 'w-28', errs.amount && 'border-oxblood/60')}
            />
            <div className="flex-1">
              <Select aria-label="Period unit" value={form.unit} onChange={set('unit')} options={UNITS} />
            </div>
          </div>
          {errs.amount && <p className="mt-1 text-xs text-oxblood">{errs.amount}</p>}
        </div>
        {f('startEvent', 'Time runs from', { placeholder: 'When the right to sue accrues' })}
        {f('notes', 'Notes', { type: 'textarea', full: true, rows: 3 })}
        {f('source', 'Source', { full: true, placeholder: 'Where this was checked' })}
        <label className="flex items-center gap-2.5 text-sm text-ink-2">
          <input type="checkbox" checked={form.copyTimeExcludable} onChange={(e) => set('copyTimeExcludable')(e.target.checked)} className="h-4 w-4 accent-navy" />
          Time to get certified copies can be excluded
        </label>
        <label className="flex items-center gap-2.5 text-sm text-ink-2">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive')(e.target.checked)} className="h-4 w-4 accent-navy" />
          Active
        </label>
        {backToDraft && (
          <p className="rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber sm:col-span-2">
            Changing the period, start event or copy-time rule sends this approved rule back to draft. The app stops using it until a Super Admin approves it again.
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function LimitationRules() {
  const dispatch = useDispatch();
  const isSuper = useSelector(selectIsSuper);
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.limitationRules);
  const [tab, setTab] = useState(params.status || '');
  const [q, setQ] = useState(params.q || '');
  const [editing, setEditing] = useState(null); // rule | 'new'
  const [importing, setImporting] = useState(false);
  const dq = useDebounced(q.trim());

  const query = useMemo(() => compact({ status: tab, q: dq, limit: 50 }), [tab, dq]);
  const load = () => dispatch(fetchLimitationRules(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const act = async (thunk, msg) => {
    try {
      await dispatch(thunk).unwrap();
      dispatch(addToast({ message: msg }));
    } catch (e) {
      dispatch(addToast({ message: e.message, tone: 'error' }));
    }
  };

  const columns = [
    { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-medium text-ink">{r.code}</span> },
    {
      key: 'title',
      label: 'Rule',
      render: (r) => (
        <div className="max-w-[20rem]">
          <p className="truncate text-ink" title={r.title}>{r.title}</p>
          <p className="truncate text-xs text-ink-3">{r.statuteRef}</p>
        </div>
      ),
    },
    { key: 'period', label: 'Period', render: (r) => <span className="font-medium text-ink">{r.period?.text || '—'}</span> },
    { key: 'startEvent', label: 'Time runs from', hideBelow: '2xl', render: (r) => <span className="block max-w-[14rem] truncate text-ink-3">{r.startEvent || '—'}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={r.status === 'approved' ? 'green' : 'amber'}>{r.status === 'approved' ? 'Approved' : 'Draft'}</Badge>
          {!r.isActive && <Badge tone="slate" dot={false}>Inactive</Badge>}
        </div>
      ),
    },
    { key: 'approvedAt', label: 'Approved', hideBelow: 'xl', render: (r) => (r.approvedAt ? formatDate(r.approvedAt) : <span className="text-ink-4">—</span>) },
  ];

  return (
    <div>
      <PageHeader
        title="Limitation rules"
        subtitle="Rules for the limitation calculator. New and imported rules are drafts; the app only uses approved, active rules."
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => setImporting(true)}>Import CSV</Button>
            <Button icon={Plus} onClick={() => setEditing('new')}>Add rule</Button>
          </>
        }
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 100))} placeholder="Code, title or statute" className={cn(inputClass, 'pl-9')} />
          </div>
          <Button variant="ghost" icon={RotateCw} onClick={load} className="sm:ml-auto">Refresh</Button>
        </div>
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={setEditing}
          rowMenu={(r) => [
            { label: 'Edit', icon: Pencil, onClick: () => setEditing(r) },
            isSuper && r.status === 'draft' && {
              label: 'Approve', icon: CircleCheck, tone: 'success',
              onClick: () => act(approveLimitationRule(r.id), `${r.code} approved. The app can use it now.`),
            },
            r.isActive
              ? { label: 'Deactivate', icon: Ban, tone: 'danger', onClick: () => act(updateLimitationRule({ id: r.id, patch: { isActive: false } }), `${r.code} hidden from the app`) }
              : { label: 'Activate', icon: CircleCheck, onClick: () => act(updateLimitationRule({ id: r.id, patch: { isActive: true } }), `${r.code} activated`) },
          ].filter(Boolean)}
          emptyText={q || tab ? 'No rules match' : 'No limitation rules yet'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreLimitationRules())} noun="rules" />
      </Panel>
      {!isSuper && <p className="mt-3 text-xs text-ink-3">Only a Super Admin can approve rules.</p>}

      {editing && <RuleForm rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <CsvImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        title="Import limitation rules"
        help="Columns: code, title, statute_ref (required), period_days or period_months (exactly one; 3 years = 36 months), start_event, copy_time_excludable, notes, source. Rows match on code. Imported rules are drafts."
        runImport={(arg) => dispatch(importLimitationRules(arg)).unwrap()}
        onApplied={() => {
          dispatch(addToast({ message: 'Limitation rules imported as drafts' }));
          load();
        }}
      />
    </div>
  );
}
