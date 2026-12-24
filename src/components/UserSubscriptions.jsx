import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Layers, Loader2 } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Badge from './ui/Badge';
import { ErrorState } from './ui/Panel';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { toErrorPayload } from '../services/api';
import { formatRupees, periodOf } from '../config/plans';
import { formatIstDate } from '../config/coupons';
import { normalizeSubscription, paidViaLabel, paymentErrorMessage, subscriptionStatusOf } from '../config/payments';

function dates(s) {
  const from = s.validFrom ? formatIstDate(s.validFrom) : null;
  if (s.endedAt && !s.active) return `${from ? `${from} to ` : 'Ended '}${formatIstDate(s.endedAt)}`;
  if (s.validUntil) return `${from ? `${from} to ` : 'Until '}${formatIstDate(s.validUntil)}`;
  return from ? `From ${from}, no end date` : 'No end date';
}

function howPaid(s) {
  if (s.paidPaise === 0) return s.couponCode ? `Free with coupon ${s.couponCode}` : 'Free';
  const parts = [`Paid ${formatRupees(s.paidPaise)}`];
  if (s.pricePaise != null && s.paidPaise != null && s.paidPaise < s.pricePaise) parts.push(`instead of ${formatRupees(s.pricePaise)}`);
  if (s.couponCode) parts.push(`with coupon ${s.couponCode}`);
  if (s.paidVia) parts.push(`· ${paidViaLabel(s.paidVia)}`);
  return parts.join(' ');
}

/**
 * Every plan one person has had (GET /users/{id}/subscriptions), newest first.
 * user: { id, name }. Viewing it is recorded in the audit log.
 */
export default function UserSubscriptions({ user, onClose }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    adminApi
      .listUserSubscriptions(user.id, { limit: 20 })
      .then((res) => {
        if (!alive) return;
        const { items: rows, nextCursor } = toList(res);
        setItems(rows.map(normalizeSubscription));
        setCursor(nextCursor);
      })
      .catch((e) => alive && setError(toErrorPayload(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [user.id, attempt]);

  const loadMore = async () => {
    setMore(true);
    try {
      const { items: rows, nextCursor } = toList(await adminApi.listUserSubscriptions(user.id, { limit: 20, cursor }));
      setItems((prev) => [...prev, ...rows.map(normalizeSubscription)]);
      setCursor(nextCursor);
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setMore(false);
    }
  };

  const current = items.find((s) => s.active);
  const name = user.name || 'This person';

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`${name}’s plans`}
      subtitle="Every plan they have bought or been given, newest first."
      footer={
        <>
          <Button
            variant="ghost"
            icon={ArrowRight}
            className="mr-auto"
            onClick={() => {
              onClose();
              navigate(`/payments?userId=${encodeURIComponent(user.id)}&name=${encodeURIComponent(user.name || '')}`);
            }}
          >
            All their payments
          </Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </>
      }
    >
      <ErrorState error={error ? { ...error, message: paymentErrorMessage(error) } : null} onRetry={() => setAttempt((n) => n + 1)} className="mb-4" />

      {loading ? (
        <p className="flex items-center gap-2 py-10 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading plans…</p>
      ) : (
        !error && (
          <>
            <div className="mb-4 flex items-center gap-3 rounded-xl bg-navy-soft/60 px-4 py-3">
              <Layers className="h-5 w-5 shrink-0 text-navy" />
              <p className="text-sm text-ink-2">
                {current ? (
                  <>
                    Right now: <span className="font-semibold text-ink">{current.plan?.name}</span>
                    {current.validUntil ? `, until ${formatIstDate(current.validUntil)}` : ', with no end date'}.
                  </>
                ) : (
                  <>No paid plan right now, so they are on the <span className="font-semibold text-ink">Free</span> plan.</>
                )}
              </p>
            </div>

            {!items.length ? (
              <p className="rounded-xl bg-surface-sunk px-4 py-8 text-center text-sm text-ink-3">They have never bought a plan.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {items.map((s) => {
                  const st = subscriptionStatusOf(s);
                  return (
                    <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                          {s.plan?.name || 'Plan'}
                          {s.plan?.period && <span className="text-xs font-normal text-ink-3">{periodOf(s.plan.period).label}</span>}
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-3">{dates(s)}</p>
                        <p className="mt-0.5 text-xs text-ink-3">{howPaid(s)}</p>
                      </div>
                      {s.orderId && (
                        <Link to={`/payments/${s.orderId}`} onClick={onClose} className="text-sm font-medium whitespace-nowrap text-navy hover:underline">
                          View payment →
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {cursor && (
              <div className="mt-3 text-center">
                <Button variant="secondary" onClick={loadMore} disabled={more}>
                  {more && <Loader2 className="h-4 w-4 animate-spin" />}
                  Show older plans
                </Button>
              </div>
            )}
            <p className="mt-3 text-xs text-ink-3">Opening this list is recorded in the audit log.</p>
          </>
        )
      )}
    </Modal>
  );
}
