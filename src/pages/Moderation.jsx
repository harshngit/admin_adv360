import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Eye, FileText, Loader2, MapPin, RotateCw, Trash2, XCircle } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { DetailList, ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import ReasonDialog from '../components/ui/ReasonDialog';
import { fetchMoreReports, fetchReport, fetchReports, resolveReport } from '../store/slices/reportsSlice';
import { addToast } from '../store/slices/uiSlice';
import { humanize } from '../services/normalize';
import { compact } from '../utils/hooks';
import { formatDateTime } from '../utils/helpers';

const TABS = [
  { value: 'open', label: 'Open' },
  { value: 'actioned', label: 'Actioned' },
  { value: 'dismissed', label: 'Dismissed' },
];
const TARGET = { message: 'Chat message', job: 'Job listing', open_request: 'Open request' };
const STATUS_TONE = { open: 'amber', actioned: 'red', dismissed: 'slate' };
const REMOVE_LABEL = { message: 'Delete message for everyone', job: 'Take listing down for good', open_request: 'Remove request as fake' };

function ReportedItem({ report }) {
  const m = report.message;
  const j = report.job;
  const o = report.openRequest;
  if (m) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-ink-3">
          {humanize(m.chatKind)} chat · {humanize(m.kind)} · sent {formatDateTime(m.sentAt)} by{' '}
          <span className="font-medium text-ink-2">{m.sender?.name || 'unknown'}</span> ({humanize(m.sender?.role)})
          {m.editedAt && ' · edited'}
          {m.deletedAt && ' · deleted'}
        </p>
        {m.body != null ? (
          <blockquote className="rounded-xl border-l-4 border-line-strong bg-surface-sunk px-4 py-3 text-sm whitespace-pre-wrap text-ink">{m.body}</blockquote>
        ) : (
          <p className="text-sm text-ink-3">{report.status === 'open' ? 'No text in this message.' : 'The message text is no longer kept now the report is resolved.'}</p>
        )}
        {m.file && (
          <a href={m.file.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy hover:underline">
            <FileText className="h-4 w-4" /> Open attached file ({m.file.mime}) <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        {m.location && (
          <a href={`https://www.google.com/maps?q=${m.location.lat},${m.location.lng}`} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy hover:underline">
            <MapPin className="h-4 w-4" /> Shared location <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        <p className="text-xs text-ink-3">Only the reported message is shown, never the chat around it.</p>
      </div>
    );
  }
  if (j) {
    return (
      <div className="space-y-3">
        <DetailList
          items={[
            ['Title', j.title],
            ['Organisation', j.orgName],
            ['Posted by', j.poster?.name],
            ['Listing status', humanize(j.status)],
          ]}
        />
        <p className="max-h-48 overflow-y-auto rounded-xl bg-surface-sunk px-4 py-3 text-sm whitespace-pre-wrap text-ink-2">{j.description}</p>
      </div>
    );
  }
  if (o) {
    return (
      <div className="space-y-3">
        <DetailList
          items={[
            ['Matter', humanize(o.matterType)],
            ['Area', o.areaText],
            ['Client', o.client?.name],
            ['Request status', humanize(o.status)],
            ['Advocates who accepted', o.acceptCount],
          ]}
        />
        <p className="max-h-48 overflow-y-auto rounded-xl bg-surface-sunk px-4 py-3 text-sm whitespace-pre-wrap text-ink-2">{o.description}</p>
        <p className="text-xs text-ink-3">Removing it as fake refunds credits to every advocate who accepted.</p>
      </div>
    );
  }
  return <p className="text-sm text-ink-3">The reported item is no longer available.</p>;
}

export default function Moderation() {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, nextCursor, status, moreStatus, error, params, current } = useSelector((s) => s.reports);
  const [tab, setTab] = useState(params.status || 'open');
  const [type, setType] = useState(params.targetType || '');
  const [openId, setOpenId] = useState(searchParams.get('report'));
  const [resolving, setResolving] = useState(null); // 'dismiss' | 'remove'

  const query = useMemo(() => compact({ status: tab, targetType: type, limit: 50 }), [tab, type]);
  const load = () => dispatch(fetchReports(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  useEffect(() => {
    if (openId) dispatch(fetchReport(openId));
  }, [dispatch, openId]);

  const close = () => {
    setOpenId(null);
    if (searchParams.get('report')) setSearchParams({}, { replace: true });
  };
  const report = current.id === openId ? current.data : null;

  const columns = [
    { key: 'targetType', label: 'Reported', render: (r) => <Badge tone="blue" dot={false}>{TARGET[r.targetType] || humanize(r.targetType)}</Badge> },
    {
      key: 'reason',
      label: 'Reason',
      render: (r) => (
        <div className="max-w-[18rem]">
          <p className="truncate text-ink">{humanize(r.reason)}</p>
          {r.note && <p className="truncate text-xs text-ink-3" title={r.note}>{r.note}</p>}
        </div>
      ),
    },
    { key: 'reporter', label: 'Reported by', render: (r) => r.reporter?.name || <span className="text-ink-4">Unnamed user</span> },
    { key: 'createdAt', label: 'When', render: (r) => formatDateTime(r.createdAt) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status]}>{humanize(r.status)}</Badge> },
  ];

  return (
    <div>
      <PageHeader
        title="Moderation"
        subtitle="Reports from users about chat messages, job listings and open requests. SOS false alerts are on the SOS monitor."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="p-4 sm:w-64">
          <Select
            aria-label="Reported item"
            value={type}
            onChange={setType}
            emptyLabel="All reported items"
            options={Object.entries(TARGET).map(([value, label]) => ({ value, label }))}
          />
        </div>
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(r) => setOpenId(r.id)}
          rowMenu={(r) => [{ label: 'Open report', icon: Eye, onClick: () => setOpenId(r.id) }]}
          emptyText={tab === 'open' ? 'No open reports. All caught up.' : 'Nothing here'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreReports())} noun="reports" />
      </Panel>

      <Modal
        open={Boolean(openId)}
        onClose={close}
        title={report ? `${TARGET[report.targetType] || 'Item'} reported: ${humanize(report.reason)}` : 'Report'}
        subtitle={report && `By ${report.reporter?.name || 'a user'} · ${formatDateTime(report.createdAt)}`}
        size="lg"
        footer={
          report?.status === 'open' && (
            <>
              <Button variant="secondary" icon={XCircle} onClick={() => setResolving('dismiss')}>Dismiss report</Button>
              <Button variant="danger" icon={Trash2} onClick={() => setResolving('remove')}>{REMOVE_LABEL[report.targetType] || 'Remove item'}</Button>
            </>
          )
        }
      >
        {current.status === 'failed' && current.id === openId ? (
          <ErrorState error={current.error} onRetry={() => dispatch(fetchReport(openId))} />
        ) : !report ? (
          <p className="flex items-center gap-2 py-8 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading report…</p>
        ) : (
          <div className="space-y-5">
            {report.note && <p className="text-sm text-ink-2"><span className="font-medium text-ink">Reporter's note:</span> {report.note}</p>}
            {report.status !== 'open' && (
              <p className="rounded-xl bg-surface-sunk px-3.5 py-3 text-sm text-ink-2">
                {humanize(report.status)} {report.resolvedAt && `on ${formatDateTime(report.resolvedAt)}`}
                {report.resolution && `: ${report.resolution}`}
              </p>
            )}
            <ReportedItem report={report} />
          </div>
        )}
      </Modal>

      <ReasonDialog
        open={Boolean(resolving)}
        onClose={() => setResolving(null)}
        title={resolving === 'remove' ? REMOVE_LABEL[report?.targetType] || 'Remove the item?' : 'Dismiss this report?'}
        subtitle={
          resolving === 'remove'
            ? 'This closes every open report on the same item.' + (report?.targetType === 'job' ? ' The note is shown to the poster.' : '')
            : 'The item stays up. Only this report is closed.'
        }
        label="Note"
        required={false}
        max={500}
        confirmLabel={resolving === 'remove' ? 'Remove' : 'Dismiss'}
        tone={resolving === 'remove' ? 'danger' : 'primary'}
        errorMessages={{ REPORT_ALREADY_RESOLVED: 'This report was already resolved. Refresh the list.' }}
        onSubmit={async (note) => {
          await dispatch(resolveReport({ id: openId, action: resolving, note })).unwrap();
          dispatch(addToast({ message: resolving === 'remove' ? 'Item removed and reports closed' : 'Report dismissed', tone: 'info' }));
          close();
        }}
      />
    </div>
  );
}
