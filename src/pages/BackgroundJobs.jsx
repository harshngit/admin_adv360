import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, ChevronDown, Info, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { fetchBackgroundJobs } from '../store/slices/backgroundJobsSlice';
import { humanize } from '../services/normalize';
import { cn, formatDateTime } from '../utils/helpers';

const STATUS_TONE = { ok: 'green', success: 'green', succeeded: 'green', done: 'green', running: 'blue', failed: 'red', error: 'red', skipped: 'slate' };

function duration(start, end) {
  if (!start || !end) return null;
  const s = (new Date(end) - new Date(start)) / 1000;
  if (Number.isNaN(s) || s < 0) return null;
  return s < 60 ? `${s.toFixed(1)} s` : `${Math.round(s / 60)} min`;
}

function JobCard({ job }) {
  const [open, setOpen] = useState(false);
  const tone = STATUS_TONE[String(job.lastStatus).toLowerCase()] || 'slate';
  return (
    <li className="px-5 py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
            {humanize(job.name)}
            {!job.enabled && <Badge tone="slate" dot={false}>Off</Badge>}
            {job.destructive && <Badge tone="red" dot={false}>Deletes data</Badge>}
          </p>
          <p className="mt-0.5 text-sm text-ink-3">{job.description}</p>
          <p className="mt-1 font-mono text-xs text-ink-3">{job.schedule}</p>
        </div>
        <div className="shrink-0 text-left text-sm sm:text-right">
          {job.lastStatus ? <Badge tone={tone}>{humanize(job.lastStatus)}</Badge> : <span className="text-ink-4">Never run</span>}
          {job.lastFinishedAt && (
            <p className="mt-1 text-xs text-ink-3">
              {formatDateTime(job.lastFinishedAt)}
              {duration(job.lastStartedAt, job.lastFinishedAt) && ` · ${duration(job.lastStartedAt, job.lastFinishedAt)}`}
            </p>
          )}
          <p className="text-xs text-ink-3">{job.runs} run{job.runs === 1 ? '' : 's'}</p>
        </div>
      </div>
      {job.lastError && (
        <p className="mt-2 rounded-lg bg-oxblood-soft px-3 py-2 font-mono text-xs break-words text-oxblood">{job.lastError}</p>
      )}
      {job.lastReport && (
        <div className="mt-2">
          <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline">
            <ChevronDown className={cn('h-3.5 w-3.5 transition', open && 'rotate-180')} /> Last report
          </button>
          {open && (
            <pre className="scroll-thin mt-2 max-h-64 overflow-auto rounded-xl bg-surface-sunk p-3 font-mono text-xs leading-relaxed text-ink-2">
              {JSON.stringify(job.lastReport, null, 2)}
            </pre>
          )}
        </div>
      )}
    </li>
  );
}

export default function BackgroundJobs() {
  const dispatch = useDispatch();
  const { purgeMode, pushProvider, items, status, error, loadedAt } = useSelector((s) => s.backgroundJobs);
  const load = () => dispatch(fetchBackgroundJobs());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Background jobs"
        subtitle="Scheduled tasks on the server: reminders, data retention and clean-up. Read-only."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>}
      />
      <ErrorState error={status === 'failed' ? error : null} onRetry={load} />

      {status === 'succeeded' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={cn('flex items-start gap-3 rounded-2xl border p-4', purgeMode === 'report' ? 'border-amber/30 bg-amber-soft' : 'border-card-edge bg-surface')}>
            {purgeMode === 'report' ? <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-oxblood" />}
            <div className="text-sm">
              <p className="font-semibold text-ink">Purge mode: {humanize(purgeMode)}</p>
              <p className="text-ink-2">
                {purgeMode === 'report'
                  ? 'Purge jobs only record what they would delete (see each report). Nothing is erased.'
                  : 'Purge jobs really delete expired data.'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-card-edge bg-surface p-4">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-navy" />
            <div className="text-sm">
              <p className="font-semibold text-ink">Push notifications: {pushProvider === 'fcm' ? 'Firebase (sent)' : 'Log only (not sent)'}</p>
              <p className="text-ink-2">{pushProvider === 'fcm' ? 'Pushes really go to phones.' : 'No Firebase keys yet, so pushes are recorded, not delivered.'}</p>
            </div>
          </div>
        </div>
      )}

      <Panel title="Jobs" subtitle={loadedAt ? `Loaded ${formatDateTime(loadedAt)}` : undefined}>
        <ul className="divide-y divide-line border-t border-line">
          {status === 'loading' && !items.length && <li className="px-5 py-8 text-sm text-ink-3">Loading…</li>}
          {status === 'succeeded' && !items.length && <li className="px-5 py-8 text-sm text-ink-3">No background jobs reported.</li>}
          {items.map((j) => <JobCard key={j.name} job={j} />)}
        </ul>
      </Panel>
    </div>
  );
}
