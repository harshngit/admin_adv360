import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, CircleCheck, Clock, Eye, Hand, Hourglass, IndianRupee, ShieldAlert, Siren, TrendingUp,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Badge from '../components/ui/Badge';
import PersonCell from '../components/ui/PersonCell';
import KebabMenu from '../components/ui/KebabMenu';
import Pagination from '../components/ui/Pagination';
import { ErrorState } from '../components/ui/Panel';
import { resourceActions } from '../store/slices/resources';
import { fetchVerifications } from '../store/slices/verificationsSlice';
import { selectIsSuper, selectRoles } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import { canAccess } from '../config/resources';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

const TODAY = new Date('2026-12-14T10:00:00'); // sample SOS data is anchored to this date

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function SampleTag() {
  return (
    <span title="This card uses sample data until the API covers it" className="rounded-full bg-surface-sunk px-2 py-0.5 text-[10px] font-semibold tracking-wide text-ink-3 uppercase">
      Sample
    </span>
  );
}

function StatCard({ icon: Icon, label, value, hint, tone = 'navy', to, sample }) {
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
          {sample && <SampleTag />}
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

function Card({ title, subtitle, action, children, className, sample }) {
  return (
    <section className={cn('rounded-2xl border border-card-edge bg-surface shadow-card', className)}>
      <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            {title} {sample && <SampleTag />}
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
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const roles = useSelector(selectRoles);
  const isSuper = useSelector(selectIsSuper);
  const canVerify = canAccess(roles, ['Verifier']);
  const ver = useSelector((s) => s.verifications);
  const sos = useSelector((s) => s.sosAlerts.items);
  const subs = useSelector((s) => s.subscriptions.items);
  const integrations = useSelector((s) => s.integrations.items);
  const [qPage, setQPage] = useState(1);
  const [qSize, setQSize] = useState(5);

  useEffect(() => {
    if (canVerify) dispatch(fetchVerifications({ limit: 100 }));
  }, [dispatch, canVerify]);

  /* Live: verification queue */
  const queue = ver.items;
  const awaiting = queue.filter((v) => v.status === 'submitted');
  const inReview = queue.filter((v) => v.status === 'in_review');
  const overdue = queue.filter((v) => v.overdue);
  const more = ver.nextCursor ? '+' : '';
  const oldest = queue[0];
  const queueRows = queue.slice((qPage - 1) * qSize, qPage * qSize);

  /* Sample: SOS, revenue, launch readiness */
  const liveSos = sos.filter((a) => ['Active', 'Escalated'].includes(a.status));
  const activeSubs = subs.filter((s) => s.status === 'Active');
  const mrr = activeSubs.reduce((sum, s) => sum + (s.plan === 'Yearly' ? s.amount / 12 : s.amount), 0);
  const responded = sos.filter((a) => a.responseMins != null);
  const avgResponse = responded.length ? (responded.reduce((s, a) => s + a.responseMins, 0) / responded.length).toFixed(1) : '—';
  const doneIntegrations = integrations.filter((i) => i.status === 'Done').length;
  const launchPct = Math.round((doneIntegrations / integrations.length) * 100);
  const sosAct = resourceActions('sosAlerts');

  const sosByDay = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(TODAY);
      d.setDate(d.getDate() - (13 - i));
      return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), A: 0, other: 0 };
    });
    const map = Object.fromEntries(days.map((d) => [d.key, d]));
    sos.forEach((a) => {
      const d = map[a.triggeredAt.slice(0, 10)];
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

      {liveSos.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-oxblood/20 bg-gradient-to-r from-oxblood-soft to-surface p-4 shadow-card sm:flex-row sm:items-center">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-oxblood text-white">
            <span className="absolute inset-0 animate-ping rounded-xl bg-oxblood opacity-25" />
            <Siren className="relative h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-oxblood">
              {liveSos.length} SOS {liveSos.length === 1 ? 'alert needs' : 'alerts need'} a response <SampleTag />
            </p>
            <p className="text-sm text-ink-2">{liveSos.map((a) => `${a.advocate} (${a.city}, Cat. ${a.category})`).join(' · ')}</p>
          </div>
          <Link to="/sos-alerts" className="inline-flex items-center gap-1.5 rounded-lg bg-oxblood px-3.5 py-2 text-sm font-medium text-white shadow-card hover:bg-oxblood-deep">
            Open SOS desk <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canVerify ? (
          <>
            <StatCard icon={Hourglass} label="Awaiting review" value={ver.status === 'loading' && !queue.length ? '…' : `${awaiting.length}${more}`} hint={`${overdue.length} past the 24-hour target`} tone="amber" to="/verifications" />
            <StatCard icon={Hand} label="In review" value={ver.status === 'loading' && !queue.length ? '…' : inReview.length} hint={oldest ? `Oldest waiting since ${formatDate(oldest.submittedAt)}` : 'Queue is empty'} to="/verifications" />
          </>
        ) : (
          <StatCard icon={Clock} label="Avg. SOS response" value={`${avgResponse} min`} hint="Across all resolved alerts" sample />
        )}
        <StatCard icon={ShieldAlert} label="Live SOS alerts" value={liveSos.length} hint={`Avg. response ${avgResponse} min`} tone="oxblood" to="/sos-alerts" sample />
        {isSuper && (
          <StatCard icon={IndianRupee} label="Monthly recurring revenue" value={`₹${Math.round(mrr).toLocaleString('en-IN')}`} hint={`${activeSubs.length} active Premium subscriptions`} tone="brass" to="/subscriptions" sample />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card
          title="SOS alerts, last 14 days"
          subtitle="Category A alerts escalate after 10 minutes without a response"
          className="xl:col-span-2"
          sample
          action={
            <div className="flex items-center gap-4 text-xs text-ink-3">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-oxblood" />Category A</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-navy/30" />B and C</span>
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

          {isSuper && (
            <Card
              title="Launch readiness"
              subtitle={`${doneIntegrations} of ${integrations.length} accounts set up`}
              sample
              action={<Link to="/integrations" className="text-xs font-medium text-navy hover:text-navy/80">View all</Link>}
            >
              <div className="px-5 pb-5">
                <div className="flex items-end justify-between">
                  <span className="text-3xl font-semibold tracking-tight text-ink">{launchPct}%</span>
                  <span className="flex items-center gap-1 text-xs text-ink-3">
                    <TrendingUp className="h-3.5 w-3.5" /> DLT, Apple & Critical Alerts take weeks
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-sunk">
                  <div className="h-full rounded-full bg-navy" style={{ width: `${launchPct}%` }} />
                </div>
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

        <Card
          title="Recent SOS activity"
          className={canVerify ? 'xl:col-span-2' : 'xl:col-span-5'}
          sample
          action={<Link to="/sos-alerts" className="text-xs font-medium text-navy hover:text-navy/80">View all</Link>}
        >
          <ul className="divide-y divide-line border-t border-line">
            {sos.slice(0, 7).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                    a.category === 'A' ? 'bg-oxblood-soft text-oxblood' : a.category === 'B' ? 'bg-amber-soft text-amber' : 'bg-navy-soft text-navy',
                  )}
                >
                  {a.category}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{a.advocate}</p>
                  <p className="truncate text-xs text-ink-3">{a.city} · {formatDateTime(a.triggeredAt)}</p>
                </div>
                <Badge>{a.status}</Badge>
                <KebabMenu
                  items={[
                    { label: 'Open SOS desk', icon: Eye, onClick: () => navigate('/sos-alerts') },
                    { label: 'Escalate', icon: ShieldAlert, tone: 'danger', disabled: a.status !== 'Active', onClick: () => { dispatch(sosAct.updateItem({ id: a.id, status: 'Escalated' })); dispatch(addToast({ message: `${a.id} escalated`, tone: 'error' })); } },
                    { label: 'Mark resolved', icon: CircleCheck, tone: 'success', disabled: a.status === 'Resolved', onClick: () => { dispatch(sosAct.updateItem({ id: a.id, status: 'Resolved', responseMins: a.responseMins ?? 5 })); dispatch(addToast({ message: `${a.id} resolved` })); } },
                  ]}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
