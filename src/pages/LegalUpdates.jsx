import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import { fetchMoreUpdates, fetchUpdates } from '../store/slices/legalUpdatesSlice';
import { humanize } from '../services/normalize';
import { compact } from '../utils/hooks';
import { formatDate, formatDateTime } from '../utils/helpers';

const TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];
export const UPDATE_TONE = { draft: 'amber', published: 'green', archived: 'slate' };
export const UPDATE_CATEGORIES = ['judgment', 'legislation', 'notification', 'court_practice', 'bar_council', 'other'];

export default function LegalUpdates() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.legalUpdates);
  const [tab, setTab] = useState(params.status || '');

  const query = useMemo(() => compact({ status: tab, limit: 20 }), [tab]);
  const load = () => dispatch(fetchUpdates(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const columns = [
    {
      key: 'title',
      label: 'Update',
      render: (r) => (
        <div className="max-w-[22rem]">
          <p className="truncate font-medium text-ink" title={r.title}>{r.title}</p>
          <p className="truncate text-xs text-ink-3">{[humanize(r.category), r.court, `${r.readMins} min read`].filter(Boolean).join(' · ')}</p>
        </div>
      ),
    },
    { key: 'file', label: 'PDF', hideBelow: 'xl', render: (r) => (r.file ? <FileText className="h-4 w-4 text-ink-3" aria-label="Has PDF" /> : <span className="text-ink-4">—</span>) },
    { key: 'updatedAt', label: 'Last edited', render: (r) => <span title={`Version ${r.version}`}>{formatDateTime(r.updatedAt)}</span> },
    { key: 'publishedAt', label: 'Published', render: (r) => (r.publishedAt ? formatDate(r.publishedAt) : <span className="text-ink-4">—</span>) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={UPDATE_TONE[r.status]}>{humanize(r.status)}</Badge> },
  ];

  return (
    <div>
      <PageHeader
        title="Legal updates"
        subtitle="Short write-ups for the app's Updates feed. Our own words only: no copied articles."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>
            <Button icon={Plus} onClick={() => navigate('/legal-updates/new')}>New update</Button>
          </>
        }
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="m-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(r) => navigate(`/legal-updates/${encodeURIComponent(r.id)}`)}
          emptyText={tab ? 'Nothing here' : 'No legal updates yet. Write the first one.'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreUpdates())} noun="updates" />
      </Panel>
    </div>
  );
}
