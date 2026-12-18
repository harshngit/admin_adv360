import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { BadgeCheck, CircleCheck, CircleX, Eye, Flag, Loader2, RotateCw, Trash2 } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { DetailList, ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Tabs from '../components/ui/Tabs';
import ReasonDialog from '../components/ui/ReasonDialog';
import { Avatar } from '../components/ui/PersonCell';
import {
  approveCareerJob, fetchCareerJob, fetchCareerJobs, fetchMoreCareerJobs, rejectCareerJob, removeCareerJob,
} from '../store/slices/careerJobsSlice';
import { addToast } from '../store/slices/uiSlice';
import { humanize } from '../services/normalize';
import { formatDate, formatDateTime } from '../utils/helpers';

const TABS = [
  { value: 'pending_review', label: 'Waiting for review' },
  { value: 'live', label: 'Live' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'closed', label: 'Closed' },
];
const TONE = { pending_review: 'amber', live: 'green', rejected: 'red', closed: 'slate' };
const STATUS_LABEL = { pending_review: 'Waiting for review', live: 'Live', rejected: 'Rejected', closed: 'Closed' };
const ERRORS = { JOB_STATE_CONFLICT: 'This listing has changed (or its last date has passed). Refresh and try again.' };

export default function CareersJobs() {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.careerJobs);
  const [tab, setTab] = useState(params.status || 'pending_review');
  const [openId, setOpenId] = useState(searchParams.get('job'));
  const [detail, setDetail] = useState({ status: 'idle', error: null });
  const [acting, setActing] = useState(null); // 'reject' | 'remove'
  const [busy, setBusy] = useState(false);

  const query = useMemo(() => ({ status: tab, limit: 50 }), [tab]);
  const load = () => dispatch(fetchCareerJobs(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  // Open from the list or a notification link; always load the full listing (audited as job.view).
  const [job, setJob] = useState(null);
  useEffect(() => {
    if (!openId) return;
    setDetail({ status: 'loading', error: null });
    dispatch(fetchCareerJob(openId))
      .unwrap()
      .then((j) => {
        setJob(j);
        setDetail({ status: 'succeeded', error: null });
      })
      .catch((e) => setDetail({ status: 'failed', error: e }));
  }, [dispatch, openId]);

  const close = () => {
    setOpenId(null);
    setJob(null);
    if (searchParams.get('job')) setSearchParams({}, { replace: true });
  };

  const approve = async () => {
    setBusy(true);
    try {
      const j = await dispatch(approveCareerJob(job.id)).unwrap();
      setJob(j);
      dispatch(addToast({ message: `"${j.title}" is live. The poster has been told.` }));
    } catch (e) {
      dispatch(addToast({ message: ERRORS[e.code] || e.message, tone: 'error' }));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Listing',
      render: (r) => (
        <div className="max-w-[18rem]">
          <p className="truncate font-medium text-ink">{r.title}</p>
          <p className="truncate text-xs text-ink-3">{r.orgName} · {humanize(r.kind)} · {humanize(r.workMode)}</p>
        </div>
      ),
    },
    {
      key: 'poster',
      label: 'Posted by',
      render: (r) => (
        <span className="flex items-center gap-1.5">
          <span className="max-w-[10rem] truncate text-ink">{r.poster?.name || 'Unnamed'}</span>
          {r.poster?.verified && <BadgeCheck className="h-4 w-4 text-brass" aria-label="Verified advocate" />}
        </span>
      ),
    },
    { key: 'city', label: 'Where', hideBelow: 'xl', render: (r) => r.city || r.location || <span className="text-ink-4">—</span> },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatDate(r.createdAt) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone={TONE[r.status]}>{STATUS_LABEL[r.status] || humanize(r.status)}</Badge>
          {r.openReports > 0 && (
            <Badge tone="red" dot={false}>
              <Flag className="h-3 w-3" /> {r.openReports}
            </Badge>
          )}
        </span>
      ),
    },
  ];

  const canDecide = job?.status === 'pending_review';
  const canRemove = job && ['pending_review', 'live'].includes(job.status);

  return (
    <div>
      <PageHeader
        title="Careers jobs"
        subtitle="Job listings posted in the app. Approve them to go live, or reject with a reason the poster can act on."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="m-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(r) => setOpenId(r.id)}
          rowMenu={(r) => [{ label: 'Open listing', icon: Eye, onClick: () => setOpenId(r.id) }]}
          emptyText={tab === 'pending_review' ? 'Nothing waiting for review.' : 'No listings here'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreCareerJobs())} noun="listings" />
      </Panel>
      <p className="mt-3 text-xs text-ink-3">Applicants and CVs are never shown here.</p>

      <Modal
        open={Boolean(openId)}
        onClose={close}
        title={job?.title || 'Job listing'}
        subtitle={job && `${job.orgName} · ${STATUS_LABEL[job.status] || humanize(job.status)}`}
        size="lg"
        footer={
          job && (canDecide || canRemove) && (
            <>
              {canRemove && <Button variant="ghost" icon={Trash2} className="mr-auto text-oxblood hover:bg-oxblood-soft hover:text-oxblood" onClick={() => setActing('remove')}>Remove for good</Button>}
              {canDecide && <Button variant="secondary" icon={CircleX} onClick={() => setActing('reject')}>Reject</Button>}
              {canDecide && (
                <Button icon={busy ? undefined : CircleCheck} onClick={approve} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Approve
                </Button>
              )}
            </>
          )
        }
      >
        {detail.status === 'failed' ? (
          <ErrorState error={detail.error} />
        ) : !job ? (
          <p className="flex items-center gap-2 py-8 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading listing…</p>
        ) : (
          <div className="space-y-5">
            {job.openReports > 0 && (
              <p className="flex items-center gap-2 rounded-xl bg-oxblood-soft px-3.5 py-2.5 text-sm text-oxblood">
                <Flag className="h-4 w-4" /> {job.openReports} open report{job.openReports === 1 ? '' : 's'} on this listing (see Moderation).
              </p>
            )}
            {job.rejectReason && (
              <p className="rounded-xl bg-surface-sunk px-3.5 py-3 text-sm text-ink-2">
                <span className="font-medium text-ink">Reason given to the poster:</span> {job.rejectReason}
              </p>
            )}
            <div className="flex items-center gap-3">
              <Avatar name={job.poster?.name || '?'} />
              <div>
                <p className="flex items-center gap-1.5 font-medium text-ink">
                  {job.poster?.name || 'Unnamed'} {job.poster?.verified && <BadgeCheck className="h-4 w-4 text-brass" />}
                </p>
                <p className="text-xs text-ink-3">{job.poster?.yearsAtBar != null ? `${job.poster.yearsAtBar} years at the bar` : 'Poster'}</p>
              </div>
            </div>
            <DetailList
              items={[
                ['Type', humanize(job.kind)],
                ['Work mode', humanize(job.workMode)],
                ['City', job.city || job.location],
                ['Court', job.court?.name],
                ['Practice areas', (job.practiceAreas || []).map(humanize).join(', ')],
                ['Pay', job.payText],
                ['Experience', job.experienceText],
                ['Apply by', job.applyBy ? formatDate(job.applyBy) : '30 days after going live'],
                ['Submitted', formatDateTime(job.createdAt)],
                ['Published', job.publishedAt && formatDateTime(job.publishedAt)],
                job.closedReason && ['Closed because', humanize(job.closedReason)],
              ]}
            />
            <div>
              <p className="mb-1.5 text-xs font-medium tracking-wide text-ink-3 uppercase">Description</p>
              <p className="max-h-64 overflow-y-auto rounded-xl bg-surface-sunk px-4 py-3 text-sm whitespace-pre-wrap text-ink-2">{job.description}</p>
            </div>
          </div>
        )}
      </Modal>

      <ReasonDialog
        open={Boolean(acting)}
        onClose={() => setActing(null)}
        title={acting === 'remove' ? 'Take this listing down for good?' : 'Reject this listing?'}
        subtitle={
          acting === 'remove'
            ? 'It cannot come back. Its open reports are closed. The poster sees your reason in the app.'
            : 'The poster sees your reason in the app and can edit and send it again.'
        }
        min={10}
        max={300}
        confirmLabel={acting === 'remove' ? 'Remove listing' : 'Reject listing'}
        tone="danger"
        errorMessages={ERRORS}
        placeholder="Pay and experience must be stated clearly."
        onSubmit={async (reason) => {
          const thunk = acting === 'remove' ? removeCareerJob : rejectCareerJob;
          const j = await dispatch(thunk({ id: job.id, reason })).unwrap();
          setJob(j);
          dispatch(addToast({ message: acting === 'remove' ? 'Listing removed' : 'Listing rejected', tone: 'info' }));
        }}
      />
    </div>
  );
}
