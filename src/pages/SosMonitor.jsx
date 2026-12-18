import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Flag, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import { fetchMoreSos, fetchSos } from '../store/slices/sosSlice';
import { SOS_STATUS } from '../services/normalize';
import { compact } from '../utils/hooks';
import { cn, formatDateTime } from '../utils/helpers';

const TABS = [
  { value: 'open', label: 'Open now' },
  { value: '', label: 'All' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'false_alert', label: 'False alerts' },
  { value: 'cancelled', label: 'Cancelled' },
];
export const SOS_TONE = { countdown: 'amber', active: 'red', responding: 'blue', resolved: 'green', cancelled: 'slate', false_alert: 'slate' };

/** Category chip: A is the most serious. */
export function SosCategory({ category }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold',
        category === 'A' ? 'bg-oxblood-soft text-oxblood' : 'bg-amber-soft text-amber',
      )}
      title={`Category ${category}`}
    >
      {category || '?'}
    </span>
  );
}

export default function SosMonitor() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.sos);
  const [tab, setTab] = useState(params.status ?? 'open');
  const [category, setCategory] = useState(params.category || '');
  const [reported, setReported] = useState(params.falseAlertReported || '');

  const query = useMemo(() => compact({ status: tab, category, falseAlertReported: reported, limit: 50 }), [tab, category, reported]);
  const load = () => dispatch(fetchSos(query));
  useEffect(() => {
    load();
    if (tab !== 'open') return undefined;
    // Open incidents change fast: refresh every 30 s while this tab is showing.
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, query]);

  const columns = [
    { key: 'category', label: 'Cat.', render: (r) => <SosCategory category={r.category} /> },
    {
      key: 'code',
      label: 'Incident',
      render: (r) => (
        <div className="max-w-[16rem]">
          <p className="font-mono text-xs font-medium text-ink">{r.code || r.id.slice(0, 8)}</p>
          <p className="truncate text-sm text-ink-2">{r.requesterName}</p>
        </div>
      ),
    },
    { key: 'addressText', label: 'Where', hideBelow: 'xl', render: (r) => <span className="block max-w-[14rem] truncate">{r.addressText || (r.location ? `${r.location.lat.toFixed(4)}, ${r.location.lng.toFixed(4)}` : '—')}</span> },
    { key: 'createdAt', label: 'Raised', render: (r) => formatDateTime(r.createdAt) },
    {
      key: 'counts',
      label: 'Responders',
      render: (r) => (
        <span className="text-ink-2" title="notified / accepted / reached">
          {r.counts.notified} · <span className="text-ink">{r.counts.accepted}</span> · <span className="text-green">{r.counts.reached}</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone={SOS_TONE[r.status] || 'slate'}>{r.statusLabel}</Badge>
          {r.falseAlertReported && r.status !== 'false_alert' && (
            <Badge tone="amber" dot={false}><Flag className="h-3 w-3" /> Reported false</Badge>
          )}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="SOS monitor"
        subtitle="Emergency alerts from advocates. Open incidents refresh every 30 seconds."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:flex">
          <div className="lg:w-48">
            <Select aria-label="Category" value={category} onChange={setCategory} emptyLabel="Any category" options={[{ value: 'A', label: 'Category A' }, { value: 'B', label: 'Category B' }]} />
          </div>
          <div className="lg:w-56">
            <Select
              aria-label="False alert reported"
              value={reported}
              onChange={setReported}
              emptyLabel="Any false-alert reports"
              options={[{ value: 'true', label: 'Reported as false alert' }, { value: 'false', label: 'Not reported' }]}
            />
          </div>
        </div>
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading' && !items.length}
          onRowClick={(r) => navigate(`/sos/${encodeURIComponent(r.id)}`)}
          emptyText={tab === 'open' ? 'No open SOS right now.' : 'No incidents match'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreSos())} noun="incidents" />
      </Panel>
      <p className="mt-3 text-xs text-ink-3">Status legend: {Object.values(SOS_STATUS).join(' · ')}. Responders: notified · accepted · reached.</p>
    </div>
  );
}
