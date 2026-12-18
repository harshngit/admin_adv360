import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, Flag, Hand, Hourglass, ShieldAlert, Siren,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Badge from '../components/ui/Badge';
import PersonCell from '../components/ui/PersonCell';
import Pagination from '../components/ui/Pagination';
import { ErrorState } from '../components/ui/Panel';
import { fetchVerifications } from '../store/slices/verificationsSlice';
import { fetchSos } from '../store/slices/sosSlice';
import { selectRoles } from '../store/slices/authSlice';
import { canAccess } from '../config/resources';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

const DAY = 864e5;
const SOS_TONE = { countdown: 'amber', active: 'red', responding: 'blue', resolved: 'green', cancelled: 'slate', false_alert: 'slate' };

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function StatCard({ icon: Icon, label, value, hint, tone = 'navy', to }) {
  const tones = {
    navy: 'bg-navy-soft text-navy',
    oxblood: 'bg-oxblood-soft text-oxblood',
    amber: 'bg-amber-soft text-amber',
    green: 'bg-green-soft text-green',
    brass: 'bg-brass-soft text-brass',
  };
  const body = (
    <div className="group h-full rounded-2xl border border-card-edge bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised">
      <div className="flex items-start justify-between">
        <span className={cn('rounded-xl p-2.5', tones[tone])}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="flex items-center gap-2">
          {to && <ArrowRight className="h-4 w-4 text-ink-4 transition group-hover:translate-x-0.5 group-hover:text-ink-3" />}
        </span>
      </div>
      <p className="mt-4 text-sm text-ink-3">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

function Card({ title, subtitle, action, children, className }) {
  return (
    <section className={cn('rounded-2xl border border-card-edge bg-surface shadow-card', className)}>
      <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const roles = useSelector(selectRoles);
  const canVerify = canAccess(roles, ['Verifier']);
  const canSos = canAccess(roles, ['Moderator']); // verifiers get 403 on SOS
  const ver = useSelector((s) => s.verifications);
  const sosList = useSelector((s) => s.sos);
  const openSos = useSelector((s) => s.sos.open.items); // polled by the top bar
  const [qPage, setQPage] = useState(1);
  const [qSize, setQSize] = useState(5);

  useEffect(() => {
    if (canVerify) dispatch(fetchVerifications({ limit: 100 }));
  }, [dispatch, canVerify]);

  // Last 14 days of SOS for the chart and the recent list (one request, newest first).
  const since = useMemo(() => new Date(Date.now() - 13 * DAY).toISOString().slice(0, 10), []);
  useEffect(() => {
    if (canSos) dispatch(fetchSos({ from: `${since}T00:00:00.000Z`, limit: 100 }));
  }, [dispatch, canSos, since]);
  const sos = sosList.params.from ? sosList.items : [];

  /* Live: verification queue */
  const queue = ver.items;
  const awaiting = queue.filter((v) => v.status === 'submitted');
  const inReview = queue.filter((v) => v.status === 'in_review');
  const overdue = queue.filter((v) => v.overdue);
  const more = ver.nextCursor ? '+' : '';
  const oldest = queue[0];
  const queueRows = queue.slice((qPage - 1) * qSize, qPage * qSize);

  /* Live: SOS */
  const catA = openSos.filter((a) => a.category === 'A').length;

  const sosByDay = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(Date.now() - (13 - i) * DAY);
      return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), A: 0, other: 0 };
    });
    const map = Object.fromEntries(days.map((d) => [d.key, d]));
    sos.forEach((a) => {
      const d = map[String(a.createdAt).slice(0, 10)];
      if (d) d[a.category === 'A' ? 'A' : 'other'] += 1;
    });
    return days;
  }, [sos]);
  const maxDay = Math.max(1, ...sosByDay.map((d) => d.A + d.other));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        subtitle={`Here's what needs attention today · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}
      />

      {canSos && openSos.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-oxblood/20 bg-gradient-to-r from-oxblood-soft to-surface p-4 shadow-card sm:flex-row sm:items-center">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-oxblood text-white">
            <span className="absolute inset-0 animate-ping rounded-xl bg-oxblood opacity-25" />
            <Siren className="relative h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-oxblood">
              {openSos.length} open SOS {catA > 0 && `· ${catA} Category A`}
            </p>
            <p className="text-sm text-ink-2">
              {openSos.slice(0, 4).map((a) => `${a.requesterName} (Cat. ${a.category}, ${a.statusLabel.toLowerCase()})`).join(' · ')}
              {openSos.length > 4 && ' …'}
            </p>
          </div>
          <Link
            to={openSos.length === 1 ? `/sos/${encodeURIComponent(openSos[0].id)}` : '/sos'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-oxblood px-3.5 py-2 text-sm font-medium text-white shadow-card hover:bg-oxblood-deep"
          >
            Open SOS monitor <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canVerify ? (
          <>
            <StatCard icon={Hourglass} label="Awaiting review" value={ver.status === 'loading' && !queue.length ? '…' : `${awaiting.length}${more}`} hint={`${overdue.length} past the 24-hour target`} tone="amber" to="/verifications" />
            <StatCard icon={Hand} label="In review" value={ver.status === 'loading' && !queue.length ? '…' : inReview.length} hint={oldest ? `Oldest waiting since ${formatDate(oldest.submittedAt)}` : 'Queue is empty'} to="/verifications" />
          </>
        ) : null}
        {canSos && (
          <StatCard icon={ShieldAlert} label="Open SOS" value={openSos.length} hint={catA ? `${catA} Category A` : 'None in Category A'} tone="oxblood" to="/sos" />
        )}
        {canSos && (
          <StatCard icon={Flag} label="SOS in the last 14 days" value={`${sos.length}${sosList.nextCursor ? '+' : ''}`} hint="Open the monitor for details" to="/sos" />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {canSos && (
        <Card
          title="SOS alerts, last 14 days"
          subtitle={sosList.nextCursor ? 'Showing the latest 100 alerts in this period' : 'Category A is the most serious'}
          className="xl:col-span-2"
          action={
            <div className="flex items-center gap-4 text-xs text-ink-3">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-oxblood" />Category A</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-navy/30" />Category B</span>
            </div>
          }
        >
          <div className="px-5 pb-5">
            <div className="flex h-56 items-end gap-1.5 sm:gap-2.5">
              {sosByDay.map((d) => {
                const total = d.A + d.other;
                return (
                  <div key={d.key} className="group relative flex h-full flex-1 flex-col justify-end">
                    <div className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-paper opacity-0 shadow-pop transition group-hover:opacity-100">
                      {d.label}: {total} ({d.A} Cat. A)
                    </div>
                    <div className="flex flex-col overflow-hidden rounded-md" style={{ height: `${(total / maxDay) * 100}%`, minHeight: total ? 4 : 0 }}>
                      <div className="bg-navy/30 transition group-hover:bg-navy/45" style={{ flex: d.other }} />
                      <div className="bg-oxblood transition group-hover:bg-oxblood-deep" style={{ flex: d.A }} />
                    </div>
                    {total === 0 && <div className="h-1 rounded-full bg-surface-sunk" />}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-1.5 sm:gap-2.5">
              {sosByDay.map((d, i) => (
                <span key={d.key} className="flex-1 text-center text-[10px] text-ink-3">{i % 2 === 1 ? d.label.split(' ')[0] : ''}</span>
              ))}
            </div>
          </div>
        </Card>
        )}

        <div className="space-y-6">
          {canVerify && (
            <Card title="Review queue" subtitle={`${queue.length}${more} open submissions`}>
              <div className="px-5 pb-5">
                <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-sunk">
                  <div className="bg-amber" style={{ width: `${queue.length ? (awaiting.length / queue.length) * 100 : 0}%` }} />
                  <div className="bg-navy/50" style={{ width: `${queue.length ? (inReview.length / queue.length) * 100 : 0}%` }} />
                </div>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {[
                    ['Awaiting review', awaiting.length, 'bg-amber'],
                    ['In review', inReview.length, 'bg-navy/50'],
                    ['Past 24 hours', overdue.length, 'bg-oxblood'],
                  ].map(([label, n, dot]) => (
                    <li key={label} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-2">
                        <span className={cn('h-2.5 w-2.5 rounded-full', dot)} />
                        {label}
                      </span>
                      <span className="font-medium text-ink">{n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {canVerify && (
          <Card
            title="Verification queue"
            subtitle="Oldest first"
            className="xl:col-span-3"
            action={<Link to="/verifications" className="text-xs font-medium text-navy hover:text-navy/80">Open queue</Link>}
          >
            <ErrorState error={ver.status === 'failed' ? ver.error : null} onRetry={() => dispatch(fetchVerifications({ limit: 100 }))} className="mx-5 mb-3" />
            <ul className="divide-y divide-line border-t border-line">
              {ver.status === 'succeeded' && queueRows.length === 0 && <li className="py-10 text-center text-sm text-ink-3">Queue is empty</li>}
              {ver.status === 'loading' && !queue.length && <li className="py-10 text-center text-sm text-ink-3">Loading…</li>}
              {queueRows.map((v) => (
                <li key={v.id}>
                  <Link to={`/verifications/${encodeURIComponent(v.id)}`} className="flex items-center gap-4 px-5 py-3 hover:bg-surface-sunk/60">
                    <div className="min-w-0 flex-1">
                      <PersonCell name={v.name} sub={[v.enrolmentNo, v.district].filter(Boolean).join(' · ')} />
                    </div>
                    <span className="hidden text-xs text-ink-3 sm:block">{formatDate(v.submittedAt)}</span>
                    {v.status === 'in_review' ? (
                      <Badge tone="blue">In review</Badge>
                    ) : v.overdue ? (
                      <Badge tone="red">Overdue</Badge>
                    ) : (
                      <Badge tone="amber">New</Badge>
                    )}
                    <BadgeCheck className="h-4 w-4 text-ink-4" />
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination
              page={Math.min(qPage, Math.max(1, Math.ceil(queue.length / qSize)))}
              pageSize={qSize}
              total={queue.length}
              onPageChange={setQPage}
              onPageSizeChange={(s) => {
                setQSize(s);
                setQPage(1);
              }}
            />
          </Card>
        )}

        {canSos && (
        <Card
          title="Recent SOS"
          className={canVerify ? 'xl:col-span-2' : 'xl:col-span-5'}
          action={<Link to="/sos" className="text-xs font-medium text-navy hover:text-navy/80">View all</Link>}
        >
          <ErrorState error={sosList.status === 'failed' ? sosList.error : null} className="mx-5 mb-3" />
          <ul className="divide-y divide-line border-t border-line">
            {sosList.status === 'succeeded' && !sos.length && <li className="py-10 text-center text-sm text-ink-3">No SOS in the last 14 days</li>}
            {sos.slice(0, 7).map((a) => (
              <li key={a.id}>
                <Link to={`/sos/${encodeURIComponent(a.id)}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-sunk/60">
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                      a.category === 'A' ? 'bg-oxblood-soft text-oxblood' : 'bg-amber-soft text-amber',
                    )}
                  >
                    {a.category}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{a.requesterName}</p>
                    <p className="truncate text-xs text-ink-3">{[a.addressText, formatDateTime(a.createdAt)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Badge tone={SOS_TONE[a.status] || 'slate'}>{a.statusLabel}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        )}
      </div>
    </div>
  );
}
