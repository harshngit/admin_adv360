import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Info, Link2, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import { LinkCourtDialog } from '../components/CourtPicker';
import { fetchEstablishments, fetchMoreEstablishments, mapEstablishment } from '../store/slices/courtDataSlice';
import { addToast } from '../store/slices/uiSlice';
import { MAPPING_SOURCE, courtDataErrorMessage } from '../config/courtData';
import { compact } from '../utils/hooks';
import { formatDateTime } from '../utils/helpers';

const TABS = [
  { value: '', label: 'All' },
  { value: 'auto', label: 'Matched automatically' },
  { value: 'advocate', label: 'Picked by advocates' },
  { value: 'admin', label: 'Set by admins' },
];
const place = (...parts) => parts.filter(Boolean).join(', ');

/** CNR codes (court establishments): the first 6 characters of a case number → one of our courts. */
export default function CourtEstablishments() {
  const dispatch = useDispatch();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.courtEstablishments);
  const [tab, setTab] = useState(params.source || '');
  const [editing, setEditing] = useState(null);

  const query = useMemo(() => compact({ source: tab, limit: 50 }), [tab]);
  const load = () => dispatch(fetchEstablishments(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (e) => <span className="rounded-md bg-surface-sunk px-2 py-1 font-mono text-xs font-semibold tracking-wide text-ink">{e.code}</span>,
    },
    {
      key: 'provider',
      label: 'Court name in eCourts',
      render: (e) => (
        <div className="max-w-[18rem]">
          <p className="truncate text-ink" title={e.providerCourtName || ''}>{e.providerCourtName || <span className="text-ink-4">Not given</span>}</p>
          <p className="truncate text-xs text-ink-3">{place(e.district, e.state)}</p>
        </div>
      ),
    },
    {
      key: 'court',
      label: 'Our court',
      render: (e) => (
        <div className="max-w-[18rem]">
          <p className="truncate font-medium text-ink" title={e.court?.name}>{e.court?.name}</p>
          <p className="truncate text-xs text-ink-3">{place(e.court?.district, e.court?.state)}</p>
        </div>
      ),
    },
    {
      key: 'source',
      label: 'Matched by',
      render: (e) => {
        const s = MAPPING_SOURCE[e.source] || { short: e.source, tone: 'slate' };
        return <Badge tone={s.tone} dot={false}>{s.short}</Badge>;
      },
    },
    { key: 'updatedAt', label: 'Updated', hideBelow: 'xl', render: (e) => <span className="whitespace-nowrap text-ink-3">{formatDateTime(e.updatedAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="CNR court codes"
        subtitle="The first 6 characters of a case number (CNR) say which court it belongs to. Each code is linked to one of our courts so linked cases show the right court."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <p className="mb-4 flex items-start gap-2.5 rounded-xl bg-navy-soft/60 px-4 py-3 text-sm text-ink-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        <span>
          Codes are matched automatically by court name, or picked by an advocate when no match was found.
          <span className="font-medium text-ink"> Check the “Matched automatically” and “Picked by advocates” tabs</span> and fix any wrong court.
          A court set by an admin is never changed automatically.
        </span>
      </p>
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ErrorState error={status === 'failed' ? { ...error, message: courtDataErrorMessage(error) } : null} onRetry={load} className="m-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={setEditing}
          rowMenu={(e) => [{ label: 'Change court', icon: Link2, onClick: () => setEditing(e) }]}
          emptyText={tab ? 'No codes here' : 'No CNR codes yet. They appear once advocates link cases.'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreEstablishments())} noun="codes" />
      </Panel>

      {editing && (
        <LinkCourtDialog
          title={`Court for code ${editing.code}`}
          subtitle="Every case number starting with this code will show this court."
          current={editing.court}
          note="Saving marks this as set by an admin. It is never changed automatically, and cases linked from now on match it straight away."
          onClose={() => setEditing(null)}
          onSave={async (courtId) => {
            await dispatch(mapEstablishment({ code: editing.code, courtId })).unwrap();
            dispatch(addToast({ tone: 'success', message: `Code ${editing.code} linked to the new court.` }));
          }}
        >
          <div className="rounded-xl border border-line px-4 py-3 text-sm">
            <p className="text-xs text-ink-3">eCourts calls it</p>
            <p className="font-medium text-ink">{editing.providerCourtName || 'No name given'}</p>
            <p className="text-xs text-ink-3">{place(editing.district, editing.state)}</p>
          </div>
        </LinkCourtDialog>
      )}
    </div>
  );
}
