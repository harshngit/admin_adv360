import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RotateCw, Search, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import PersonCell from '../components/ui/PersonCell';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import { inputClass } from '../components/ui/FormField';
import { fetchVerifications, fetchMoreVerifications } from '../store/slices/verificationsSlice';
import { compact, useDebounced } from '../utils/hooks';
import { BAR_COUNCILS, councilName } from '../services/normalize';
import { cn, formatDateTime } from '../utils/helpers';

// '' = open (the API default): submitted + in review, oldest first.
// Decided tabs are newest decision first; "All" is newest submission first.
const TABS = [
  { value: '', label: 'Open' },
  { value: 'submitted', label: 'Awaiting review' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];
const DECIDED_TABS = new Set(['approved', 'rejected', 'all']);

export const verificationTone = (status) =>
  ({ submitted: 'amber', in_review: 'blue', approved: 'green', rejected: 'red' })[status] || 'slate';

export default function Verifications() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.verifications);
  const [tab, setTab] = useState(params.status || '');
  const [council, setCouncil] = useState(params.council || '');
  const [state, setState] = useState(params.state || '');
  const [district, setDistrict] = useState(params.district || '');
  const debounced = useDebounced(JSON.stringify({ council: council.trim(), state: state.trim(), district: district.trim() }));

  const query = useMemo(() => compact({ status: tab, ...JSON.parse(debounced), limit: 25 }), [tab, debounced]);
  const load = () => dispatch(fetchVerifications(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const filtered = council || state || district;
  const columns = [
    {
      key: 'name',
      label: 'Applicant',
      render: (r) => (
        <div className="max-w-[16rem]">
          <PersonCell name={r.name} sub={r.rollName && r.rollName !== r.name ? `On roll: ${r.rollName}` : r.courtName} />
        </div>
      ),
    },
    {
      key: 'enrolmentNo',
      label: 'Enrolment',
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-ink">{r.enrolmentNo || '—'}</p>
          {r.council && <p className="mt-0.5 text-xs text-ink-3" title={councilName(r.council)}>{r.council} · {councilName(r.council)}</p>}
        </div>
      ),
    },
    { key: 'district', label: 'District', hideBelow: '2xl', render: (r) => [r.district, r.state].filter(Boolean).join(', ') || '—' },
    {
      key: 'submittedAt',
      label: 'Submitted',
      render: (r) => (
        <div>
          <p>{formatDateTime(r.submittedAt)}</p>
          {r.overdue && <p className="mt-0.5 text-xs font-medium text-oxblood">Over 24 h</p>}
        </div>
      ),
    },
    { key: 'claimedBy', label: 'Reviewer', render: (r) => r.claimedBy || <span className="text-ink-4">Unclaimed</span> },
    DECIDED_TABS.has(tab) && {
      key: 'reviewedAt',
      label: 'Decided',
      render: (r) =>
        r.reviewedAt ? (
          <div>
            <span>{formatDateTime(r.reviewedAt)}</span>
            {r.rejectReason && (
              <p className="max-w-[12rem] truncate text-xs text-ink-3" title={r.rejectReason}>{r.rejectReason}</p>
            )}
          </div>
        ) : (
          <span className="text-ink-4">—</span>
        ),
    },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={verificationTone(r.status)}>{r.statusLabel}</Badge> },
  ].filter(Boolean);

  return (
    <div>
      <PageHeader
        title="Verification queue"
        subtitle={
          DECIDED_TABS.has(tab)
            ? tab === 'all'
              ? 'Every submitted enrolment, newest first.'
              : 'Decided enrolments, newest decision first.'
            : 'Advocate enrolments, oldest first. Claim a submission, check it against the Bar Council roll, then approve or reject.'
        }
        actions={
          <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>
            Refresh
          </Button>
        }
      />

      <Panel>
        <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-line px-4 pt-3">
          {TABS.map((t) => (
            <button
              key={t.value || 'open'}
              type="button"
              onClick={() => setTab(t.value)}
              className={cn(
                '-mb-px border-b-2 px-3 pb-3 text-sm font-medium whitespace-nowrap transition',
                tab === t.value ? 'border-navy text-navy' : 'border-transparent text-ink-3 hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid gap-2 p-4 sm:grid-cols-3 lg:flex lg:items-center">
          <div className="lg:w-64">
            <Select
              aria-label="Bar Council"
              value={council}
              onChange={setCouncil}
              emptyLabel="All Bar Councils"
              options={Object.entries(BAR_COUNCILS).map(([code, name]) => ({ value: code, label: `${name} (${code})` }))}
            />
          </div>
          <div className="relative lg:w-44">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className={cn(inputClass, 'pl-9')} />
          </div>
          <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className={cn(inputClass, 'lg:w-44')} />
          {filtered && (
            <Button
              variant="ghost"
              icon={X}
              onClick={() => {
                setCouncil('');
                setState('');
                setDistrict('');
              }}
            >
              Clear
            </Button>
          )}
        </div>

        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />

        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(r) => navigate(`/verifications/${encodeURIComponent(r.id)}`)}
          emptyText={filtered || tab ? 'No submissions match these filters' : 'The queue is empty. Nice work.'}
        />
        <LoadMore
          count={items.length}
          hasMore={Boolean(nextCursor)}
          loading={moreStatus === 'loading'}
          onLoadMore={() => dispatch(fetchMoreVerifications())}
          noun="submissions"
        />
      </Panel>
    </div>
  );
}
