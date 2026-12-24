import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, Layers, Loader2, RotateCw, Search, ShieldCheck, Undo2, UserRound, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import { inputClass } from '../components/ui/FormField';
import { Buyer, Paid, PaymentStatus, RefundDialog } from '../components/PaymentBits';
import UserSubscriptions from '../components/UserSubscriptions';
import { usePlans } from './Coupons';
import { fetchMorePayments, fetchPayments, refundPayment } from '../store/slices/paymentsSlice';
import { addToast } from '../store/slices/uiSlice';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { AUDIENCES, formatRupees, periodOf } from '../config/plans';
import { formatIstDate, formatIstDateTime, istDayStart } from '../config/coupons';
import { PROVIDERS, STATUS_ORDER, paidViaLabel, paymentErrorMessage, statusOf } from '../config/payments';
import { compact, useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

const MAX_EXPORT = 5000;

function Tile({ label, value, sub, tone }) {
  return (
    <div className="rounded-2xl border border-card-edge bg-surface px-5 py-4 shadow-card">
      <p className="text-xs text-ink-3">{label}</p>
      <p className={cn('mt-1 text-2xl font-semibold tracking-tight', tone || 'text-ink')}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
    </div>
  );
}

/** Coupon codes for the coupon filter (first 100, newest first). */
function useCouponOptions() {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    let alive = true;
    adminApi
      .listCoupons({ limit: 100 })
      .then((res) => alive && setOptions(toList(res).items.map((c) => ({ value: c.id, label: c.code }))))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return options;
}

function access(p) {
  const s = p.subscription;
  if (!s) return <span className="text-ink-4">—</span>;
  if (s.active) return <span className="text-green">{s.validUntil ? `Until ${formatIstDate(s.validUntil)}` : 'No end date'}</span>;
  return <span className="text-ink-3">Ended {s.endedAt ? formatIstDate(s.endedAt) : ''}</span>;
}

export default function Payments() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { items, nextCursor, status, moreStatus, error, summary } = useSelector((s) => s.payments);
  const plans = usePlans();
  const couponOptions = useCouponOptions();

  // Filters that other pages can link to: ?userId=&name=  ?couponId=&couponCode=  ?planId=
  const userId = params.get('userId') || '';
  const userName = params.get('name') || '';
  const couponId = params.get('couponId') || '';
  const planId = params.get('planId') || '';
  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k === 'userId' && !v) next.delete('name');
    if (k === 'couponId' && !v) next.delete('couponCode');
    setParams(next, { replace: true });
  };

  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');
  const [audience, setAudience] = useState('');
  const [provider, setProvider] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [plansOf, setPlansOf] = useState(null); // user for the "their plans" pop-up
  const [refunding, setRefunding] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [tabCounts, setTabCounts] = useState(null);
  const dq = useDebounced(q.trim());

  const filters = useMemo(
    () => compact({
      q: dq.slice(0, 100), audience, provider, planId, couponId, userId,
      from: from ? istDayStart(from) : '',
      to: to ? istDayStart(to, 1) : '',
    }),
    [dq, audience, provider, planId, couponId, userId, from, to],
  );
  const query = useMemo(() => compact({ ...filters, status: tab, limit: 50 }), [filters, tab]);
  const load = () => dispatch(fetchPayments(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  // Tab counts come from the summary of the "All" tab (a status filter would zero the others).
  useEffect(() => {
    if (status === 'succeeded' && !tab && summary) setTabCounts({ ...summary.byStatus, '': summary.orders });
  }, [status, tab, summary]);
  useEffect(() => setTabCounts(null), [filters]);

  const tabs = [{ value: '', label: 'All' }, ...STATUS_ORDER.map((s) => ({ value: s, label: statusOf(s).short }))].map((t) => ({
    ...t,
    count: tabCounts?.[t.value],
  }));
  const anyFilter = Object.keys(filters).length > 0;
  const clearAll = () => {
    setQ('');
    setAudience('');
    setProvider('');
    setFrom('');
    setTo('');
    setParams({}, { replace: true });
  };

  const planOptions = plans
    .filter((p) => !p.isFree)
    .map((p) => ({
      value: p.id,
      label: `${p.name} · ${AUDIENCES.find((a) => a.value === p.audience)?.label ?? ''}${p.archivedAt ? ' (archived)' : ''}`,
    }));

  const download = async () => {
    setExporting(true);
    try {
      const csv = await adminApi.exportPaymentsCsv({ ...filters, status: tab || undefined });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      const capped = (summary?.orders ?? 0) > MAX_EXPORT;
      dispatch(addToast({
        tone: capped ? 'info' : 'success',
        message: capped ? `Downloaded the newest ${MAX_EXPORT.toLocaleString('en-IN')} payments. Narrow the dates to get the rest.` : 'Payments downloaded.',
      }));
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: paymentErrorMessage(e) }));
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    { key: 'createdAt', label: 'When', render: (p) => <span className="whitespace-nowrap text-ink-2">{formatIstDateTime(p.createdAt)}</span> },
    { key: 'user', label: 'Person', render: (p) => <div className="max-w-[16rem]"><Buyer user={p.user} /></div> },
    {
      key: 'plan',
      label: 'Plan',
      render: (p) => (
        <div>
          <p className="text-ink">{p.plan?.name || p.planName}</p>
          {p.plan?.period && <p className="text-xs text-ink-3">{periodOf(p.plan.period).label}</p>}
        </div>
      ),
    },
    {
      key: 'paid',
      label: 'Paid',
      render: (p) => (
        <div>
          <Paid original={p.originalPaise} final={p.finalPaise} />
          {p.coupon?.code && <p className="font-mono text-xs text-navy">{p.coupon.code}</p>}
        </div>
      ),
    },
    { key: 'paidVia', label: 'How', hideBelow: '2xl', render: (p) => <span className="text-ink-3">{paidViaLabel(p.paidVia) || '—'}</span> },
    { key: 'status', label: 'Status', render: (p) => <PaymentStatus status={p.status} short /> },
    { key: 'access', label: 'Plan access', hideBelow: 'xl', render: access },
  ];

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Every purchase in the app: who bought what, what they paid, and refunds."
        actions={
          <Button variant="secondary" icon={exporting ? undefined : Download} onClick={download} disabled={exporting || !items.length}>
            {exporting && <Loader2 className="h-4 w-4 animate-spin" />}
            Download CSV
          </Button>
        }
      />

      {/* Totals for everything matching the filters (all pages) */}
      <div className="mb-2 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile
          label="Money collected"
          value={summary ? formatRupees(summary.collectedPaise) : '…'}
          sub={summary ? `${summary.successful.toLocaleString('en-IN')} successful purchases` : null}
        />
        <Tile label="Refunded" value={summary ? formatRupees(summary.refundedPaise) : '…'} tone={summary?.refundedPaise ? 'text-amber' : null} sub="Returned to people" />
        <Tile label="Net income" value={summary ? formatRupees(summary.netPaise) : '…'} tone="text-green" sub="Collected minus refunds" />
        <Tile
          label="Discounts given"
          value={summary ? formatRupees(summary.discountPaise) : '…'}
          sub={summary ? `On ${formatRupees(summary.grossPaise)} of full prices` : null}
        />
      </div>
      <p className="mb-6 text-xs text-ink-3">
        {anyFilter || tab ? 'Totals for the payments matching your filters, across all pages.' : 'Totals for all payments.'}
      </p>

      <Panel>
        <Tabs tabs={tabs} value={tab} onChange={setTab} />

        <div className="space-y-3 p-4">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className={cn(inputClass, 'pl-9')} />
            </div>
            <Select aria-label="Plan" value={planId} onChange={(v) => setParam('planId', v)} emptyLabel="Any plan" options={planOptions} />
            <Select
              aria-label="Coupon"
              value={couponId}
              onChange={(v) => setParam('couponId', v)}
              emptyLabel="With or without a coupon"
              options={couponOptions}
              searchable
            />
            <Select
              aria-label="Who bought"
              value={audience}
              onChange={setAudience}
              emptyLabel="Clients and advocates"
              options={AUDIENCES.map((a) => ({ value: a.value, label: `Bought by ${a.label.toLowerCase()}` }))}
            />
            <Select aria-label="How they paid" value={provider} onChange={setProvider} emptyLabel="Any way of paying" options={PROVIDERS} />
            <label className="flex items-center gap-2 text-sm text-ink-3">
              <span className="w-10 shrink-0">From</span>
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} aria-label="From date" />
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-3">
              <span className="w-10 shrink-0">Until</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} aria-label="Until date (including)" />
            </label>
            <div className="flex items-center gap-2">
              {anyFilter && <Button variant="ghost" icon={X} onClick={clearAll}>Clear filters</Button>}
              <Button variant="ghost" icon={RotateCw} onClick={load} className="ml-auto">Refresh</Button>
            </div>
          </div>

          {userId && (
            <p className="inline-flex items-center gap-2 rounded-full bg-navy-soft px-3 py-1 text-sm text-navy">
              <UserRound className="h-4 w-4" />
              Only payments by <span className="font-semibold">{userName || 'one person'}</span>
              <button type="button" onClick={() => setParam('userId', '')} aria-label="Show everyone's payments" className="rounded-full p-0.5 hover:bg-navy/10">
                <X className="h-3.5 w-3.5" />
              </button>
            </p>
          )}
        </div>

        <ErrorState error={status === 'failed' ? { ...error, message: paymentErrorMessage(error) } : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={items}
          loading={status === 'loading'}
          onRowClick={(p) => navigate(`/payments/${p.id}`)}
          rowMenu={(p) => [
            { label: 'Open payment', icon: Eye, onClick: () => navigate(`/payments/${p.id}`) },
            p.user && { label: 'Their plans', icon: Layers, onClick: () => setPlansOf(p.user) },
            p.user && !userId && {
              label: 'Only their payments', icon: UserRound,
              onClick: () => setParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('userId', p.user.id);
                next.set('name', p.user.name || '');
                return next;
              }, { replace: true }),
            },
            p.status === 'granted' && { divider: true },
            p.status === 'granted' && { label: p.finalPaise ? 'Refund' : 'End free plan', icon: Undo2, tone: 'danger', onClick: () => setRefunding(p) },
          ].filter(Boolean)}
          emptyText={anyFilter || tab ? 'No payments match these filters' : 'No payments yet'}
        />
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMorePayments())} noun="payments" />
      </Panel>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-3">
        <ShieldCheck className="h-3.5 w-3.5" /> Phone numbers, emails and Razorpay ids are partly hidden. Opening this list is recorded in the audit log.
      </p>

      {plansOf && <UserSubscriptions user={plansOf} onClose={() => setPlansOf(null)} />}
      <RefundDialog
        open={Boolean(refunding)}
        payment={refunding}
        onClose={() => setRefunding(null)}
        onSubmit={async (reason) => {
          const p = refunding;
          await dispatch(refundPayment({ id: p.id, reason })).unwrap();
          dispatch(addToast({ tone: 'success', message: p.finalPaise ? `${formatRupees(p.finalPaise)} refunded. Their plan has ended.` : 'The free plan has ended.' }));
          load(); // totals change
        }}
      />
    </div>
  );
}
