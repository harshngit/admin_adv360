import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Copy, CreditCard, Loader2 } from 'lucide-react';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { ErrorState } from '../components/ui/Panel';
import CouponRedemptions from '../components/CouponRedemptions';
import { CouponCard, usePlans } from './Coupons';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { toErrorPayload } from '../services/api';
import { addToast } from '../store/slices/uiSlice';
import { couponErrorMessage, couponStatus, describeDates, describeDiscount, normalizeCoupon } from '../config/coupons';

/*
 * "Who used it" pages:
 *   /coupons/:id/uses             one coupon
 *   /coupons/given-to/:advocateId every coupon given to one advocate (with totals)
 * The coupons page passes the coupon / advocate in router state; after a reload they're looked up again.
 */

const MAX_PAGES = 20; // safety stop when searching the list for a coupon by id

/** There is no "get one coupon" route, so look through the list (newest first) for it. */
async function findCoupon(id) {
  let cursor;
  for (let i = 0; i < MAX_PAGES; i += 1) {
    const { items, nextCursor } = toList(await adminApi.listCoupons({ limit: 100, cursor }));
    const hit = items.find((c) => c.id === id);
    if (hit) return normalizeCoupon(hit);
    if (!nextCursor) return null;
    cursor = nextCursor;
  }
  return null;
}

function BackLink() {
  return (
    <Link to="/coupons" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Coupons
    </Link>
  );
}

function Loading({ error, what, onRetry }) {
  return (
    <div>
      <BackLink />
      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading {what}…</p>
      )}
    </div>
  );
}

function OneCoupon({ id }) {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const fromStore = useSelector((s) => s.coupons.items.find((c) => c.id === id));
  const known = state?.coupon?.id === id ? state.coupon : fromStore;
  const [coupon, setCoupon] = useState(known ?? null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const plans = usePlans();
  const planById = useMemo(() => Object.fromEntries(plans.map((p) => [p.id, p])), [plans]);

  useEffect(() => {
    if (coupon) return undefined;
    let alive = true;
    setError(null);
    findCoupon(id)
      .then((c) => {
        if (!alive) return;
        if (c) setCoupon(c);
        else setError({ status: 404, message: 'This coupon no longer exists.' });
      })
      .catch((e) => alive && setError({ ...toErrorPayload(e), message: couponErrorMessage(toErrorPayload(e)) }));
    return () => {
      alive = false;
    };
  }, [id, coupon, attempt]);

  if (!coupon) return <Loading error={error} what="coupon" onRetry={() => setAttempt((n) => n + 1)} />;

  const status = couponStatus(coupon);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      dispatch(addToast({ tone: 'success', message: `${coupon.code} copied.` }));
    } catch {
      dispatch(addToast({ tone: 'error', message: 'Could not copy. Select the code and copy it by hand.' }));
    }
  };

  return (
    <div>
      <BackLink />
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">
            Who used <span className="font-mono text-navy">{coupon.code}</span>
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-3">
            <Badge tone={status.tone}>{status.label}</Badge>
            <span>{describeDiscount(coupon)}</span>
            <span>· {describeDates(coupon)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/payments?couponId=${encodeURIComponent(coupon.id)}`} className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-ink-2 transition hover:bg-surface-sunk hover:text-ink">
            <CreditCard className="h-4 w-4" /> Payments with this code
          </Link>
          <Button variant="secondary" icon={Copy} onClick={copy}>Copy code</Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <CouponRedemptions coupon={coupon} />
        <aside className="xl:sticky xl:top-6 xl:self-start">
          <p className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">About this coupon</p>
          <CouponCard coupon={coupon} planById={planById} preview />
        </aside>
      </div>
    </div>
  );
}

function AdvocateCoupons({ advocateId }) {
  const { state } = useLocation();
  const [advocate, setAdvocate] = useState(state?.advocate?.id === advocateId ? state.advocate : null);
  const [coupons, setCoupons] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  // Their coupons fill the "which coupon" filter and, after a reload, give us the advocate's name.
  useEffect(() => {
    let alive = true;
    setError(null);
    adminApi
      .listCoupons({ assignedTo: advocateId, limit: 100 })
      .then((res) => {
        if (!alive) return;
        const items = toList(res).items.map(normalizeCoupon);
        setCoupons(items);
        setAdvocate((a) => a ?? items[0]?.assignedTo ?? { id: advocateId, name: null, enrolmentNo: null });
      })
      .catch((e) => alive && setError({ ...toErrorPayload(e), message: couponErrorMessage(toErrorPayload(e)) }));
    return () => {
      alive = false;
    };
  }, [advocateId, attempt]);

  if (!advocate || !coupons) return <Loading error={error} what="coupons" onRetry={() => setAttempt((n) => n + 1)} />;

  return (
    <div>
      <BackLink />
      <div className="mb-6 flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brass-soft text-brass">
          <Briefcase className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">
            Coupons given to {advocate.name || 'this advocate'}
          </h1>
          <p className="mt-1 text-sm text-ink-3">
            {advocate.enrolmentNo && <>Enrolment no. {advocate.enrolmentNo} · </>}
            {coupons.length ? (
              <>Codes: <span className="font-mono font-medium text-ink-2">{coupons.map((c) => c.code).join(', ')}</span></>
            ) : (
              'No coupons are given to this advocate right now.'
            )}
          </p>
        </div>
      </div>
      <p className="mb-6 text-sm text-ink-3">
        Every use of these coupons, newest first. Their clients, or anyone else with the code, may have used them.
      </p>
      <CouponRedemptions advocate={advocate} coupons={coupons} />
    </div>
  );
}

export default function CouponUses() {
  const { id, advocateId } = useParams();
  // key: a fresh page (and fresh state) when moving between coupons
  return advocateId ? <AdvocateCoupons key={advocateId} advocateId={advocateId} /> : <OneCoupon key={id} id={id} />;
}
