import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CircleCheck, CircleX, GitMerge, Loader2, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import FormField from '../components/ui/FormField';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import ReasonDialog from '../components/ui/ReasonDialog';
import {
  approveCourtRequest, fetchCourtRequests, fetchMoreCourtRequests, mergeCourtRequest, rejectCourtRequest,
} from '../store/slices/courtRequestsSlice';
import { fetchCourtOptions } from '../store/slices/courtsSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { COURT_KINDS, humanize } from '../services/normalize';
import { formatDate, formatDateTime } from '../utils/helpers';

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'merged', label: 'Merged' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];
const TONE = { pending: 'amber', approved: 'green', merged: 'blue', rejected: 'red' };
const ERRORS = {
  COURT_EXISTS: 'A court with this name and state already exists. Use "Merge" and pick it instead.',
  COURT_REQUEST_DECIDED: 'Someone has already decided this request. Refresh the list.',
};

function ApproveDialog({ request, onClose }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    name: request.name, kind: '', state: request.state, district: request.district || '', city: request.city || '', websiteUrl: '',
  });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.kind) local.kind = 'Pick the kind of court.';
    if (!form.name.trim()) local.name = 'Required.';
    if (!form.state.trim()) local.state = 'Required.';
    if (form.websiteUrl && !form.websiteUrl.startsWith('https://')) local.websiteUrl = 'Links must start with https://';
    setErrs(local);
    if (Object.keys(local).length) return;
    const body = { kind: form.kind, name: form.name.trim(), state: form.state.trim() };
    ['district', 'city', 'websiteUrl'].forEach((k) => {
      if (form[k].trim()) body[k] = form[k].trim();
    });
    setBusy(true);
    setError(null);
    try {
      await dispatch(approveCourtRequest({ id: request.id, body })).unwrap();
      dispatch(addToast({ message: `${body.name} added to the court directory` }));
      onClose();
    } catch (err) {
      setErrs(fieldErrors(err));
      setError(ERRORS[err.code] ? { message: ERRORS[err.code] } : err);
    } finally {
      setBusy(false);
    }
  };

  const f = (key, label, extra = {}) => <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />;
  return (
    <Modal
      open
      onClose={onClose}
      title="Approve: add this court"
      subtitle="Check the details. Anything you change here overrides what the user wrote."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="approve-court-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Add court
          </Button>
        </>
      }
    >
      <form id="approve-court-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ErrorState error={error} /></div>
        {request.note && (
          <p className="rounded-xl bg-surface-sunk px-3.5 py-3 text-sm text-ink-2 sm:col-span-2">
            <span className="font-medium text-ink">Note from {request.requestedBy?.name || 'the user'}:</span> {request.note}
          </p>
        )}
        {f('name', 'Court name', { required: true, full: true })}
        {f('kind', 'Kind', { type: 'select', required: true, options: COURT_KINDS.map((k) => ({ value: k, label: humanize(k) })) })}
        {f('state', 'State', { required: true })}
        {f('district', 'District')}
        {f('city', 'City')}
        {f('websiteUrl', 'Official website', { type: 'url', full: true, placeholder: 'https://…', hint: 'Official .gov.in / .nic.in links only. Leave empty if unsure.' })}
      </form>
    </Modal>
  );
}

function MergeDialog({ request, onClose }) {
  const dispatch = useDispatch();
  const options = useSelector((s) => s.courts.options);
  const [courtId, setCourtId] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchCourtOptions());
  }, [dispatch]);

  const submit = async () => {
    if (!courtId) {
      setError({ message: 'Pick the court the user should use.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await dispatch(mergeCourtRequest({ id: request.id, courtId })).unwrap();
      dispatch(addToast({ message: 'Request merged. The user will be pointed to the existing court.' }));
      onClose();
    } catch (err) {
      setError(ERRORS[err.code] ? { message: ERRORS[err.code] } : err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Merge: the court is already listed"
      subtitle={`Requested: ${request.name}, ${[request.district, request.state].filter(Boolean).join(', ')}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Merge
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <ErrorState error={error} />
        <label htmlFor="merge-court" className="block text-sm font-medium text-ink-2">Existing court</label>
        <Select
          id="merge-court"
          value={courtId}
          onChange={setCourtId}
          searchable
          placeholder={options.status === 'loading' ? 'Loading courts…' : 'Search and pick a court'}
          options={options.items.map((c) => ({ value: c.id, label: [c.name, c.district || c.state].filter(Boolean).join(' · ') }))}
        />
        <p className="text-xs text-ink-3">Active courts only (first 100). Search by name.</p>
      </div>
    </Modal>
  );
}

export default function CourtRequests() {
  const dispatch = useDispatch();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.courtRequests);
  const [tab, setTab] = useState(params.status || 'pending');
  const [approving, setApproving] = useState(null);
  const [merging, setMerging] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  const query = useMemo(() => ({ status: tab, limit: 50 }), [tab]);
  const load = () => dispatch(fetchCourtRequests(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const columns = [
    {
      key: 'name',
      label: 'Requested court',
      render: (r) => (
        <div className="max-w-[18rem]">
          <p className="truncate font-medium text-ink">{r.name}</p>
          <p className="truncate text-xs text-ink-3">{[r.city, r.district, r.state].filter(Boolean).join(', ')}</p>
        </div>
      ),
    },
    {
      key: 'requestedBy',
      label: 'Asked by',
      render: (r) => (
        <div>
          <p className="text-ink">{r.requestedBy?.name || 'Unnamed user'}</p>
          <p className="text-xs text-ink-3">{humanize(r.requestedBy?.role)}</p>
        </div>
      ),
    },
    { key: 'note', label: 'Note', hideBelow: 'xl', render: (r) => (r.note ? <span className="block max-w-[14rem] truncate" title={r.note}>{r.note}</span> : <span className="text-ink-4">—</span>) },
    { key: 'createdAt', label: 'Asked', render: (r) => formatDate(r.createdAt) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <div>
          <Badge tone={TONE[r.status]}>{humanize(r.status)}</Badge>
          {r.court && <p className="mt-0.5 max-w-[12rem] truncate text-xs text-ink-3" title={r.court.name}>→ {r.court.name}</p>}
          {r.rejectReason && <p className="mt-0.5 max-w-[12rem] truncate text-xs text-ink-3" title={r.rejectReason}>{r.rejectReason}</p>}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Court requests"
        subtitle="Users asking for a court that isn't in the directory. Add it, point them to an existing one, or explain why not."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="m-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          rowMenu={(r) =>
            r.status === 'pending'
              ? [
                  { label: 'Approve and add court', icon: CircleCheck, tone: 'success', onClick: () => setApproving(r) },
                  { label: 'Merge with existing court', icon: GitMerge, onClick: () => setMerging(r) },
                  { divider: true },
                  { label: 'Reject', icon: CircleX, tone: 'danger', onClick: () => setRejecting(r) },
                ]
              : [{ label: `Decided ${r.decidedAt ? formatDateTime(r.decidedAt) : ''}`, disabled: true }]
          }
          emptyText={tab === 'pending' ? 'No pending requests. All caught up.' : 'Nothing here'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreCourtRequests())} noun="requests" />
      </Panel>

      {approving && <ApproveDialog request={approving} onClose={() => setApproving(null)} />}
      {merging && <MergeDialog request={merging} onClose={() => setMerging(null)} />}
      <ReasonDialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title={`Reject "${rejecting?.name}"?`}
        subtitle="The user sees this reason."
        min={3}
        max={500}
        confirmLabel="Reject request"
        tone="danger"
        errorMessages={ERRORS}
        placeholder="This court is already listed as …"
        onSubmit={async (reason) => {
          await dispatch(rejectCourtRequest({ id: rejecting.id, reason })).unwrap();
          dispatch(addToast({ message: 'Request rejected', tone: 'info' }));
        }}
      />
    </div>
  );
}
