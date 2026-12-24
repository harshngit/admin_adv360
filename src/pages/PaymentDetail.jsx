import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Layers, Loader2, Lock, ReceiptIndianRupee, Undo2, UserRound } from 'lucide-react';
import Panel, { DetailList, ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Buyer, PaymentStatus, RefundDialog } from '../components/PaymentBits';
import UserSubscriptions from '../components/UserSubscriptions';
import { fetchPayment, refundPayment } from '../store/slices/paymentsSlice';
import { addToast } from '../store/slices/uiSlice';
import { AUDIENCES, formatRupees, periodOf } from '../config/plans';
import { formatIstDate, formatIstDateTime } from '../config/coupons';
import { LEDGER_TEXT, paidViaLabel, paymentErrorMessage, statusOf } from '../config/payments';
import { cn } from '../utils/helpers';

const LEDGER_TONE = {
  order_created: 'bg-navy', payment_captured: 'bg-green', granted: 'bg-green',
  payment_failed: 'bg-oxblood', refunded: 'bg-amber', expired: 'bg-ink-4',
};

function BackLink() {
  return (
    <Link to="/payments" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Payments
    </Link>
  );
}

/** Price breakdown like a receipt. */
function Receipt({ p }) {
  const row = (label, value, cls) => (
    <div className={cn('flex items-baseline justify-between gap-4 py-1.5 text-sm', cls)}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  );
  return (
    <div className="px-5 pb-5">
      {row(`${p.plan?.name || 'Plan'} (${periodOf(p.plan?.period).label.toLowerCase()})`, formatRupees(p.originalPaise), 'text-ink-2')}
      {p.discountPaise > 0 &&
        row(
          <>Coupon <span className="font-mono font-semibold text-navy">{p.coupon?.code}</span></>,
          `− ${formatRupees(p.discountPaise)}`,
          'text-green',
        )}
      <div className="my-2 border-t border-dashed border-line-strong" />
      {row('They paid', p.finalPaise === 0 ? '₹0 (free)' : formatRupees(p.finalPaise), 'text-base font-semibold text-ink')}
      {p.refund && row('Refunded', `− ${formatRupees(p.refund.amountPaise)}`, 'text-amber')}
    </div>
  );
}

export default function PaymentDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { current: p, currentStatus, currentError } = useSelector((s) => s.payments);
  const [refunding, setRefunding] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchPayment(id));
  }, [dispatch, id]);

  if (!p || p.id !== id) {
    return (
      <div>
        <BackLink />
        {currentStatus === 'failed' ? (
          <ErrorState error={{ ...currentError, message: paymentErrorMessage(currentError) }} onRetry={() => dispatch(fetchPayment(id))} />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading payment…</p>
        )}
      </div>
    );
  }

  const st = statusOf(p.status);
  const sub = p.subscription;
  const audience = AUDIENCES.find((a) => a.value === p.plan?.audience);

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-soft text-navy">
              <ReceiptIndianRupee className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">
                {p.finalPaise === 0 ? 'Free' : formatRupees(p.finalPaise)} for {p.plan?.name || 'a plan'}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                <PaymentStatus status={p.status} />
                <span>by {p.user?.name || 'Unnamed user'}</span>
                <span>· {formatIstDateTime(p.createdAt)}</span>
              </p>
            </div>
          </div>
          {p.status === 'granted' && (
            <Button variant="danger" icon={Undo2} onClick={() => setRefunding(true)}>
              {p.finalPaise ? `Refund ${formatRupees(p.finalPaise)}` : 'End free plan'}
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm text-ink-3">{st.help}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Who bought it">
            <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <Buyer user={p.user} />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={Layers} onClick={() => setPlansOpen(true)}>Their plans</Button>
                <Link to={`/payments?userId=${encodeURIComponent(p.user?.id || '')}&name=${encodeURIComponent(p.user?.name || '')}`}>
                  <span className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-ink-2 transition hover:bg-surface-sunk hover:text-ink">
                    <UserRound className="h-4 w-4" /> All their payments
                  </span>
                </Link>
              </div>
            </div>
          </Panel>

          <Panel title="What they paid" subtitle={audience ? `A plan for ${audience.label.toLowerCase()}` : undefined}>
            <Receipt p={p} />
          </Panel>

          <Panel title="History" subtitle="Everything that happened to this payment, oldest first.">
            {p.ledger.length ? (
              <ol className="px-5 pb-5">
                {p.ledger.map((l, i) => (
                  <li key={l.id} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < p.ledger.length - 1 && <span className="absolute top-4 bottom-0 left-[5px] w-px bg-line" />}
                    <span className={cn('relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ring-surface', LEDGER_TONE[l.kind] || 'bg-ink-4')} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                        <span className="font-medium text-ink">{LEDGER_TEXT[l.kind] || l.kind}</span>
                        <span className="text-xs text-ink-3">{formatIstDateTime(l.createdAt)}</span>
                      </p>
                      <p className="text-xs text-ink-3">
                        {formatRupees(l.amountPaise)}
                        {l.providerRef && <> · Razorpay ref <span className="font-mono">{l.providerRef}</span></>}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 pb-5 text-sm text-ink-3">No history recorded.</p>
            )}
            <p className="flex items-center gap-1.5 border-t border-line px-5 py-3 text-xs text-ink-3">
              <Lock className="h-3.5 w-3.5" /> This history can't be edited or deleted by anyone.
            </p>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Plan access">
            <div className="px-5 pb-5">
              {sub ? (
                <>
                  <Badge tone={sub.active ? 'green' : 'slate'}>{sub.active ? 'Active now' : 'Ended'}</Badge>
                  <p className="mt-3 text-sm text-ink-2">
                    {sub.active
                      ? sub.validUntil
                        ? `They can use ${p.plan?.name} until ${formatIstDate(sub.validUntil)}.`
                        : `They can use ${p.plan?.name} with no end date.`
                      : `Ended on ${formatIstDate(sub.endedAt || sub.validUntil)}.`}
                  </p>
                  <p className="mt-1 text-xs text-ink-3">Started {formatIstDate(sub.validFrom)}</p>
                </>
              ) : (
                <p className="text-sm text-ink-3">
                  {['created', 'failed', 'expired'].includes(p.status) ? 'No plan was given, because this was never paid.' : 'No plan linked yet.'}
                </p>
              )}
            </div>
          </Panel>

          {p.refund && (
            <Panel title="Refund">
              <div className="px-5 pb-5">
                <DetailList
                  items={[
                    ['Amount', p.refund.amountPaise ? formatRupees(p.refund.amountPaise) : '₹0 (plan ended only)'],
                    ['When', formatIstDateTime(p.refund.refundedAt)],
                    ['Reason', p.refund.reason, { full: true }],
                    p.refund.refundId && ['Razorpay refund', p.refund.refundId, { mono: true, full: true }],
                  ]}
                />
              </div>
            </Panel>
          )}

          <Panel title="Payment details">
            <div className="px-5 pb-5">
              <DetailList
                items={[
                  ['Paid with', p.provider === 'none' ? '100% coupon (no payment)' : paidViaLabel(p.paidVia) || 'Razorpay', { full: true }],
                  ['Started', formatIstDateTime(p.createdAt)],
                  p.paidAt && ['Paid', formatIstDateTime(p.paidAt)],
                  p.grantedAt && ['Plan given', formatIstDateTime(p.grantedAt)],
                  p.failedAt && ['Failed', formatIstDateTime(p.failedAt)],
                  p.status === 'created' && ['Checkout ends', formatIstDateTime(p.expiresAt)],
                  p.providerOrderId && ['Razorpay order', p.providerOrderId, { mono: true }],
                  p.providerPaymentId && ['Razorpay payment', p.providerPaymentId, { mono: true }],
                  ['Payment id', p.id, { mono: true, full: true }],
                ]}
              />
              <p className="mt-4 text-xs text-ink-3">Razorpay ids show only their last 6 characters. Opening this page is recorded in the audit log.</p>
            </div>
          </Panel>
        </div>
      </div>

      {plansOpen && p.user && <UserSubscriptions user={p.user} onClose={() => setPlansOpen(false)} />}
      <RefundDialog
        open={refunding}
        payment={p}
        onClose={() => setRefunding(false)}
        onSubmit={async (reason) => {
          await dispatch(refundPayment({ id: p.id, reason })).unwrap();
          dispatch(addToast({ tone: 'success', message: p.finalPaise ? `${formatRupees(p.finalPaise)} refunded. Their plan has ended.` : 'The free plan has ended.' }));
        }}
      />
    </div>
  );
}
