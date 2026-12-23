import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Button from './ui/Button';
import Badge from './ui/Badge';
import Select from './ui/Select';
import Panel, { ErrorState } from './ui/Panel';
import { inputClass } from './ui/FormField';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { toErrorPayload } from '../services/api';
import { formatRupees } from '../config/plans';
import { couponErrorMessage, formatIstDate, formatIstDateTime, istDayStart, normalizeRedemption } from '../config/coupons';
import { compact } from '../utils/hooks';
import { cn } from '../utils/helpers';

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-card-edge bg-surface px-5 py-4 shadow-card">
      <p className="text-xs text-ink-3">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
    </div>
  );
}

/**
 * Totals, filters and the list of uses. Pass `coupon` for one coupon, or `advocate`
 * ({ id, name, enrolmentNo }) for every coupon given to that advocate; `coupons` fills the coupon filter.
 */
export default function CouponRedemptions({ coupon, advocate, coupons = [] }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [couponId, setCouponId] = useState('');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  // `to` is the last day picked, so the API's (exclusive) `to` is midnight after it.
  const query = useMemo(
    () => compact({
      from: from ? istDayStart(from) : '',
      to: to ? istDayStart(to, 1) : '',
      assignedTo: advocate?.id,
      couponId: advocate ? couponId : '',
      limit: 50,
    }),
    [from, to, couponId, advocate],
  );
  const fetchPage = (q) => (coupon ? adminApi.listCouponRedemptions(coupon.id, q) : adminApi.listAllCouponRedemptions(q));

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetchPage(query)
      .then((res) => {
        if (!alive) return;
        const { items: rows, nextCursor } = toList(res);
        setItems(rows.map(normalizeRedemption));
        setCursor(nextCursor);
        setSummary(res?.summary ?? null);
      })
      .catch((e) => alive && setError(toErrorPayload(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, coupon?.id, reload]);

  const loadMore = async () => {
    setMore(true);
    try {
      const { items: rows, nextCursor } = toList(await fetchPage({ ...query, cursor }));
      setItems((prev) => [...prev, ...rows.map(normalizeRedemption)]);
      setCursor(nextCursor);
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setMore(false);
    }
  };

  const filtered = Boolean(from || to || couponId);
  const scope = filtered ? 'With these filters' : 'All time';

  return (
    <div className="space-y-6">
      {/* Totals */}
      {coupon && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Times used" value={coupon.usedCount.toLocaleString('en-IN')} sub="All time" />
          <Stat
            label="Uses left"
            value={coupon.remainingUses == null ? 'Unlimited' : coupon.remainingUses.toLocaleString('en-IN')}
            sub={coupon.totalLimit ? `Out of ${coupon.totalLimit.toLocaleString('en-IN')}` : 'No total limit'}
          />
          <Stat label="Discount given" value={formatRupees(coupon.totalDiscountGivenPaise)} sub="All time" />
          <Stat label="Last used" value={coupon.lastUsedAt ? formatIstDate(coupon.lastUsedAt) : 'Never'} />
        </div>
      )}
      {advocate && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Coupons given" value={summary ? summary.couponsGiven : '…'} />
          <Stat label="Times used" value={summary ? Number(summary.totalRedemptions).toLocaleString('en-IN') : '…'} sub={scope} />
          <Stat label="Different people" value={summary ? Number(summary.uniqueUsers).toLocaleString('en-IN') : '…'} sub={scope} />
          <Stat label="Discount given" value={summary ? formatRupees(summary.totalDiscountGivenPaise) : '…'} sub={scope} />
        </div>
      )}

      <Panel>
        {/* Filters */}
        <div className="flex flex-wrap items-end gap-3 p-4">
          {advocate && coupons.length > 1 && (
            <div className="w-52">
              <p className="mb-1.5 text-xs font-medium text-ink-2">Coupon</p>
              <Select value={couponId} onChange={setCouponId} emptyLabel="All their coupons" options={coupons.map((c) => ({ value: c.id, label: c.code }))} />
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-2">Used from</span>
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={cn(inputClass, 'w-44')} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-2">Used until (including)</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={cn(inputClass, 'w-44')} />
          </label>
          {filtered && (
            <Button
              variant="ghost"
              onClick={() => {
                setFrom('');
                setTo('');
                setCouponId('');
              }}
            >
              Clear filters
            </Button>
          )}
          <p className="text-xs text-ink-3 sm:ml-auto sm:self-center">Dates are in India time.</p>
        </div>

        <ErrorState
          error={error ? { ...error, message: couponErrorMessage(error) } : null}
          onRetry={() => setReload((n) => n + 1)}
          className="mx-4 mb-4"
        />

        {/* Uses */}
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-190 text-sm">
            <thead className="bg-surface-sunk/60 text-left text-xs font-medium text-ink-3">
              <tr>
                <th className="px-4 py-2.5">When</th>
                <th className="px-4 py-2.5">Person</th>
                {advocate && <th className="px-4 py-2.5">Code</th>}
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5 text-right">Price</th>
                <th className="px-4 py-2.5 text-right">Discount</th>
                <th className="px-4 py-2.5 text-right">They paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center text-ink-3">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : !items.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center text-ink-3">
                    {filtered ? 'Nobody used it in these dates.' : 'Nobody has used it yet.'}
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="align-top transition hover:bg-surface-sunk/40">
                    <td className="px-4 py-3 whitespace-nowrap text-ink-2">{formatIstDateTime(r.usedAt)}</td>
                    <td className="px-4 py-3">
                      <p className="flex items-center gap-2 font-medium text-ink">
                        {r.user?.name || 'Unnamed user'}
                        <Badge tone={r.user?.role === 'advocate' ? 'brass' : 'slate'} dot={false}>
                          {r.user?.role === 'advocate' ? 'Advocate' : 'Client'}
                        </Badge>
                      </p>
                      <p className="text-xs text-ink-3">{[r.user?.phone, r.user?.email].filter(Boolean).join(' · ')}</p>
                    </td>
                    {advocate && <td className="px-4 py-3 font-mono text-xs font-semibold text-navy">{r.couponCode}</td>}
                    <td className="px-4 py-3 text-ink-2">{r.plan?.name}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-ink-3">{formatRupees(r.originalPaise)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-green">− {formatRupees(r.discountPaise)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-medium text-ink">{r.finalPaise === 0 ? 'Free' : formatRupees(r.finalPaise)}</span>
                      {r.paymentStatus === 'refunded' && <Badge tone="amber" className="ml-2">Refunded</Badge>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-3">
          <p>
            {items.length > 0 && <span className="mr-2 font-medium text-ink-2">Showing {items.length}{cursor ? '' : ' · end of list'}.</span>}
            Phone numbers and emails are partly hidden for privacy. Refunded uses are still listed and still count towards the limits.
          </p>
          {cursor && !loading && (
            <Button variant="secondary" onClick={loadMore} disabled={more}>
              {more && <Loader2 className="h-4 w-4 animate-spin" />}
              Show more
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}
