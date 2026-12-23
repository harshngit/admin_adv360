import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase, CalendarClock, Copy, IndianRupee, Layers, Loader2, Lock, Pencil, Percent, Plus, Power, PowerOff, RotateCw, Search,
  Shuffle, TicketPercent, UserRound, Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Tabs from '../components/ui/Tabs';
import Select from '../components/ui/Select';
import { errorClass, inputClass } from '../components/ui/FormField';
import { ChoiceCard, IconButton, Note, Segmented, Step, Tips } from '../components/ui/FormSteps';
import AdvocatePicker from '../components/AdvocatePicker';
import { createCoupon, fetchCoupons, fetchMoreCoupons, updateCoupon } from '../store/slices/couponsSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { AUDIENCES, MAX_PRICE_PAISE, formatRupees, normalizePlan, periodOf } from '../config/plans';
import {
  CODE_PATTERN, MAX_TOTAL_USES, MAX_USES_PER_PERSON, couponErrorMessage, couponStatus, describeDates, describeDiscount,
  formatIstDate, istDateOf, istDayStart, lastIstDayOf, priceAfter, suggestCode, todayIst,
} from '../config/coupons';
import { compact, useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

// The API filters on switched on / off; "starts later", "ended" etc. are shown on each card.
const TABS = [
  { value: '', label: 'All' },
  { value: 'true', label: 'Switched on' },
  { value: 'false', label: 'Turned off' },
];
const GIVEN_OPTIONS = [
  { value: 'true', label: 'Given to an advocate' },
  { value: 'false', label: 'Not given to anyone' },
  { value: 'advocate', label: 'Given to a specific advocate…' },
];
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'most_used', label: 'Most used first' },
];

/** All plans (both audiences, archived too, so old coupons still show plan names). */
export function usePlans() {
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    let alive = true;
    adminApi
      .listPlans({ includeArchived: true })
      .then((res) => alive && setPlans(toList(res).items.map(normalizePlan)))
      .catch(() => {}); // names fall back to "1 plan"; the editor says so
    return () => {
      alive = false;
    };
  }, []);
  return plans;
}

/* ------------------------------ Coupon card ------------------------------ */

function Detail({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-ink-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function plansText(planIds, planById) {
  if (!planIds) return 'Works on every paid plan';
  const names = planIds.map((pid) => planById[pid]?.name).filter(Boolean);
  if (names.length !== planIds.length) return `Only on ${planIds.length} chosen ${planIds.length === 1 ? 'plan' : 'plans'}`;
  return `Only on ${names.join(', ')}`;
}

/** How a coupon looks to the admin. `preview` hides the actions (used beside the editor). */
export function CouponCard({ coupon, planById, preview, busy, onEdit, onToggle, onCopy, onUses }) {
  const status = couponStatus(coupon);
  const used = coupon.usedCount ?? 0;
  const pct = coupon.totalLimit ? Math.min(100, Math.round((used / coupon.totalLimit) * 100)) : 0;
  return (
    <article
      className={cn(
        'flex flex-col rounded-2xl border border-card-edge bg-surface shadow-card transition',
        !preview && 'hover:shadow-raised',
        !preview && ['off', 'ended', 'used'].includes(status.key) && 'opacity-75',
      )}
    >
      <div className="relative rounded-t-2xl border-b-2 border-dashed border-line bg-navy-soft/50 px-5 pt-4 pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-ink-3 uppercase">Coupon code</p>
            <p className="mt-0.5 flex items-center gap-1.5">
              <span className="truncate font-mono text-xl font-semibold tracking-wide text-navy">{coupon.code || 'YOURCODE'}</span>
              {!preview && <IconButton label="Copy code" icon={Copy} onClick={onCopy} />}
            </p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-ink">{describeDiscount(coupon)}</p>
        {/* ticket notches */}
        <span className="absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full border border-card-edge bg-paper" />
        <span className="absolute -right-2.5 -bottom-2.5 h-5 w-5 rounded-full border border-card-edge bg-paper" />
      </div>

      <ul className="flex-1 space-y-2.5 p-5">
        <Detail icon={CalendarClock}>{describeDates(coupon)}</Detail>
        <Detail icon={Users}>
          {coupon.totalLimit ? (
            <>
              <span>
                <span className="font-medium text-ink">{used.toLocaleString('en-IN')}</span> of {coupon.totalLimit.toLocaleString('en-IN')} used
                <span className="text-ink-3"> · {(coupon.remainingUses ?? Math.max(0, coupon.totalLimit - used)).toLocaleString('en-IN')} left</span>
              </span>
              <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-surface-sunk">
                <span className={cn('block h-full rounded-full', pct >= 100 ? 'bg-amber' : 'bg-green')} style={{ width: `${pct}%` }} />
              </span>
            </>
          ) : (
            <span>
              <span className="font-medium text-ink">{used.toLocaleString('en-IN')}</span> used, unlimited uses
            </span>
          )}
          {!preview && used > 0 && (
            <span className="mt-1 block text-xs text-ink-3">
              {formatRupees(coupon.totalDiscountGivenPaise)} discount given
              {coupon.lastUsedAt && ` · last used ${formatIstDate(coupon.lastUsedAt)}`}
            </span>
          )}
        </Detail>
        <Detail icon={UserRound}>
          {coupon.perUserLimit == null
            ? 'A person can use it any number of times'
            : coupon.perUserLimit === 1
              ? 'Once per person'
              : `Up to ${coupon.perUserLimit} times per person`}
        </Detail>
        <Detail icon={Layers}>{plansText(coupon.planIds, planById)}</Detail>
        <Detail icon={Briefcase}>
          {coupon.assignedTo ? (
            <>
              Given to <span className="font-medium text-ink">{coupon.assignedTo.name || 'an advocate'}</span>
              {coupon.assignedTo.enrolmentNo && <span className="block text-xs text-ink-3">Enrolment no. {coupon.assignedTo.enrolmentNo}</span>}
            </>
          ) : (
            <span className="text-ink-3">Not given to any advocate</span>
          )}
        </Detail>
      </ul>

      {!preview && (
        <div className="flex items-center justify-end gap-1 border-t border-line px-3 py-2.5">
          {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin text-ink-3" />}
          <Button variant="ghost" icon={Users} onClick={onUses} className="mr-auto px-3 py-1.5">Who used it</Button>
          <Button variant="ghost" icon={coupon.isActive ? PowerOff : Power} onClick={onToggle} disabled={busy} className="px-3 py-1.5">
            {coupon.isActive ? 'Turn off' : 'Turn on'}
          </Button>
          <Button variant="secondary" icon={Pencil} onClick={onEdit} disabled={busy} className="px-3 py-1.5">Edit</Button>
        </div>
      )}
    </article>
  );
}

/* ------------------------------ Editor ------------------------------ */

const rupees = (paise) => (paise == null ? '' : String(paise / 100));

const toForm = (c) => ({
  code: c?.code ?? '',
  kind: c?.kind ?? 'percent',
  percent: c?.kind === 'percent' ? String(c.value) : '',
  amount: c?.kind === 'fixed' ? rupees(c.value) : '',
  capOn: Boolean(c?.maxDiscountPaise),
  cap: rupees(c?.maxDiscountPaise),
  startMode: c?.validFrom ? 'date' : 'now',
  startDate: c?.validFrom ? istDateOf(c.validFrom) : '',
  endMode: c?.validTo ? 'date' : 'never',
  endDate: c?.validTo ? lastIstDayOf(c.validTo) : '',
  totalMode: c?.totalLimit ? 'limit' : 'none',
  total: c?.totalLimit ? String(c.totalLimit) : '',
  perMode: c?.perUserLimit == null ? (c ? 'none' : 'once') : c.perUserLimit === 1 ? 'once' : 'limit',
  per: c?.perUserLimit > 1 ? String(c.perUserLimit) : '',
  plansMode: c?.planIds ? 'some' : 'all',
  planIds: c?.planIds ?? [],
  assignedTo: c?.assignedTo ?? null, // { id, name, enrolmentNo } | null
  isActive: c?.isActive ?? true,
});

const toPaise = (v) => Math.round(Number(v) * 100);

/** Form → API fields (everything except code and kind). */
const toBody = (f) => ({
  value: f.kind === 'percent' ? Number(f.percent) : toPaise(f.amount),
  maxDiscountPaise: f.kind === 'percent' && f.capOn ? toPaise(f.cap) : null,
  validFrom: f.startMode === 'date' && f.startDate ? istDayStart(f.startDate) : null,
  validTo: f.endMode === 'date' && f.endDate ? istDayStart(f.endDate, 1) : null,
  totalLimit: f.totalMode === 'limit' ? Number(f.total) : null,
  perUserLimit: f.perMode === 'once' ? 1 : f.perMode === 'limit' ? Number(f.per) : null,
  planIds: f.plansMode === 'some' ? f.planIds : null,
  assignedToUserId: f.assignedTo?.id ?? null,
  isActive: f.isActive,
});

const isWhole = (v, min, max) => v !== '' && Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max;
const isMoney = (v) => v !== '' && Number(v) > 0 && toPaise(v) <= MAX_PRICE_PAISE && Math.abs(Number(v) * 100 - toPaise(v)) < 1e-6;

function validate(f) {
  const e = {};
  if (!CODE_PATTERN.test(f.code)) e.code = 'Use 3 to 32 letters or numbers. Dashes (-) and underscores (_) are fine; spaces are not.';
  if (f.kind === 'percent' && !isWhole(f.percent, 1, 100)) e.value = 'Type a whole number from 1 to 100.';
  if (f.kind === 'fixed' && !isMoney(f.amount)) e.value = 'Type an amount in rupees above ₹0, with at most 2 digits after the point.';
  if (f.kind === 'percent' && f.capOn && !isMoney(f.cap)) e.maxDiscountPaise = 'Type the most it can take off, in rupees.';
  if (f.startMode === 'date' && !f.startDate) e.validFrom = 'Pick the first day, or choose "Right away".';
  if (f.endMode === 'date' && !f.endDate) e.validTo = 'Pick the last day, or choose "No end date".';
  if (f.startMode === 'date' && f.endMode === 'date' && f.startDate && f.endDate && f.endDate < f.startDate) {
    e.validTo = 'The last day must be on or after the first day.';
  }
  if (f.totalMode === 'limit' && !isWhole(f.total, 1, MAX_TOTAL_USES)) e.totalLimit = 'Type a whole number from 1 to 10,00,000.';
  if (f.perMode === 'limit' && !isWhole(f.per, 2, MAX_USES_PER_PERSON)) e.perUserLimit = 'Type a whole number from 2 to 1000 (or choose "Once").';
  if (f.plansMode === 'some' && !f.planIds.length) e.planIds = 'Tick at least one plan, or choose "All paid plans".';
  return e;
}

/** API field paths → our error keys (e.g. planIds.0 → planIds). */
const errorsFrom = (err) =>
  Object.fromEntries(Object.entries(fieldErrors(err)).map(([k, v]) => [k.split('.')[0], v]));

function FieldError({ children }) {
  return children ? <p className="mt-1.5 text-xs text-oxblood">{children}</p> : null;
}

function CouponEditor({ coupon, plans, onClose, onCreated }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => toForm(coupon));
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const editing = Boolean(coupon);

  // Each form key clears the error shown for its API field.
  const ERROR_KEY = {
    percent: 'value', amount: 'value', kind: 'value', capOn: 'maxDiscountPaise', cap: 'maxDiscountPaise',
    startMode: 'validFrom', startDate: 'validFrom', endMode: 'validTo', endDate: 'validTo',
    totalMode: 'totalLimit', total: 'totalLimit', perMode: 'perUserLimit', per: 'perUserLimit', plansMode: 'planIds', planIds: 'planIds',
    assignedTo: 'assignedToUserId',
  };
  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    const ek = ERROR_KEY[k] || k;
    if (errs[ek]) setErrs((p) => ({ ...p, [ek]: undefined }));
  };

  const paidPlans = plans.filter((p) => !p.isFree && (!p.archivedAt || form.planIds.includes(p.id)));
  const planById = Object.fromEntries(plans.map((p) => [p.id, p]));
  const body = toBody(form);
  // Preview only: boxes not filled in yet show as "…" / no limit instead of NaN.
  const clean = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === 'number' && !Number.isFinite(v) ? null : v]));
  const draft = {
    ...coupon, code: form.code, kind: form.kind, usedCount: coupon?.usedCount ?? 0, ...clean, value: clean.value ?? 0, assignedTo: form.assignedTo,
  };

  // Worked example on a real plan: the first chosen plan, or the first paid one.
  const sample = (form.plansMode === 'some' && planById[form.planIds[0]]) || paidPlans.find((p) => !p.archivedAt);
  const samplePays = sample ? priceAfter(draft, sample.pricePaise) : null;

  const submit = async (e) => {
    e.preventDefault();
    const local = validate(form);
    setErrs(local);
    if (Object.keys(local).length) {
      setError({ message: 'A few things need fixing. They are marked in red below.' });
      return undefined;
    }
    setError(null);

    let payload;
    if (!editing) {
      payload = { code: form.code, kind: form.kind, ...body };
    } else {
      // Compare with the coupon as the form first read it, so untouched fields are never re-sent.
      const before = toBody(toForm(coupon));
      payload = Object.fromEntries(Object.entries(body).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])));
      if (!Object.keys(payload).length) return onClose();
    }

    setBusy(true);
    try {
      if (editing) await dispatch(updateCoupon({ id: coupon.id, patch: payload })).unwrap();
      else await dispatch(createCoupon(payload)).unwrap();
      dispatch(addToast({ tone: 'success', message: editing ? `${form.code} saved.` : `Coupon ${form.code} created.` }));
      if (!editing) onCreated();
      onClose();
    } catch (err) {
      setErrs(errorsFrom(err));
      setError({ ...err, message: err.fields?.length ? 'A few things need fixing. They are marked in red below.' : couponErrorMessage(err) });
      if (err.code === 'COUPON_CODE_TAKEN') setErrs({ code: couponErrorMessage(err) });
      if (err.code === 'COUPON_ASSIGNEE_NOT_ADVOCATE') setErrs({ assignedToUserId: couponErrorMessage(err) });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const togglePlan = (pid) =>
    set('planIds', form.planIds.includes(pid) ? form.planIds.filter((x) => x !== pid) : [...form.planIds, pid]);

  let step = 0;
  const next = () => {
    step += 1;
    return step;
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={editing ? `Edit coupon ${coupon.code}` : 'Create a coupon'}
      subtitle="Fill in the steps below. The card on the right shows how the coupon works."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="coupon-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Save changes' : 'Create coupon'}
          </Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form id="coupon-form" onSubmit={submit} noValidate className="space-y-6">
          <ErrorState error={error} />

          <Step
            n={next()}
            title="The code people type"
            hint={editing ? "A coupon's code can't be changed. Create a new coupon for a new code." : 'Short and easy to type. Capital letters are easiest to read.'}
          >
            {editing ? (
              <p className="flex items-center gap-2 rounded-xl bg-surface-sunk px-4 py-3 font-mono text-sm font-semibold text-ink-2">
                <Lock className="h-4 w-4 text-ink-3" /> {coupon.code}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label="Coupon code"
                    value={form.code}
                    maxLength={32}
                    onChange={(e) => set('code', e.target.value.replace(/\s+/g, '').toUpperCase())}
                    placeholder="e.g. LAUNCH20"
                    className={cn(inputClass, 'max-w-xs flex-1 font-mono tracking-wide uppercase', errs.code && errorClass)}
                  />
                  <Button variant="secondary" icon={Shuffle} onClick={() => set('code', suggestCode())}>Make one for me</Button>
                </div>
                <FieldError>{errs.code}</FieldError>
              </>
            )}
          </Step>

          <Step n={next()} title="How much does it take off?">
            {editing ? (
              <p className="mb-3 flex items-center gap-2 text-xs text-ink-3">
                <Lock className="h-3.5 w-3.5" /> {form.kind === 'percent' ? 'Percentage off' : 'Fixed amount off'} (the type can't be changed)
              </p>
            ) : (
              <div role="radiogroup" className="mb-4 flex flex-col gap-2 sm:flex-row">
                <ChoiceCard selected={form.kind === 'percent'} onClick={() => set('kind', 'percent')} icon={Percent} title="A percentage off" text="e.g. 20% off the plan price" />
                <ChoiceCard selected={form.kind === 'fixed'} onClick={() => set('kind', 'fixed')} icon={IndianRupee} title="A fixed amount off" text="e.g. ₹50 off the plan price" />
              </div>
            )}

            {form.kind === 'percent' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-ink-2">
                  <input
                    type="number" min="1" max="100" inputMode="numeric" aria-label="Percentage off"
                    value={form.percent}
                    onChange={(e) => set('percent', e.target.value)}
                    placeholder="20"
                    className={cn(inputClass, 'w-24', errs.value && errorClass)}
                  />
                  <span>% off</span>
                </div>
                <FieldError>{errs.value}</FieldError>
                <div>
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-2">
                    <input type="checkbox" checked={form.capOn} onChange={(e) => set('capOn', e.target.checked)} className="h-4 w-4 accent-navy" />
                    Set the most it can take off
                  </label>
                  {form.capOn && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-ink-2 sm:pl-6.5">
                      <span>Never more than</span>
                      <MoneyInput value={form.cap} onChange={(v) => set('cap', v)} invalid={errs.maxDiscountPaise} label="Most it can take off" placeholder="100" />
                    </div>
                  )}
                  <FieldError>{errs.maxDiscountPaise}</FieldError>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm text-ink-2">
                  <MoneyInput value={form.amount} onChange={(v) => set('amount', v)} invalid={errs.value} label="Amount off" placeholder="50" />
                  <span>off</span>
                </div>
                <FieldError>{errs.value}</FieldError>
              </>
            )}

            {sample && (
              <p className="mt-4 rounded-xl bg-green-soft px-3.5 py-3 text-sm text-green">
                Example: on <span className="font-semibold">{sample.name}</span> ({formatRupees(sample.pricePaise)} {periodOf(sample.billingPeriod).short}),
                people pay <span className="font-semibold">{samplePays === 0 ? '₹0 (free)' : formatRupees(samplePays)}</span>
                {samplePays !== sample.pricePaise && ` instead of ${formatRupees(sample.pricePaise)}`}.
              </p>
            )}
          </Step>

          <Step n={next()} title="When can it be used?" hint="Dates are in India time.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-sm font-medium text-ink-2">Starts</p>
                <Segmented
                  label="Starts"
                  value={form.startMode}
                  onChange={(v) => set('startMode', v)}
                  options={[{ value: 'now', label: 'Right away' }, { value: 'date', label: 'On a date' }]}
                />
                {form.startMode === 'date' && (
                  <input
                    type="date" aria-label="First day"
                    value={form.startDate}
                    onChange={(e) => set('startDate', e.target.value)}
                    className={cn(inputClass, 'mt-2', errs.validFrom && errorClass)}
                  />
                )}
                <FieldError>{errs.validFrom}</FieldError>
              </div>
              <div>
                <p className="mb-1.5 text-sm font-medium text-ink-2">Ends</p>
                <Segmented
                  label="Ends"
                  value={form.endMode}
                  onChange={(v) => set('endMode', v)}
                  options={[{ value: 'never', label: 'No end date' }, { value: 'date', label: 'After a date' }]}
                />
                {form.endMode === 'date' && (
                  <>
                    <input
                      type="date" aria-label="Last day it works"
                      value={form.endDate}
                      min={form.startMode === 'date' && form.startDate ? form.startDate : todayIst()}
                      onChange={(e) => set('endDate', e.target.value)}
                      className={cn(inputClass, 'mt-2', errs.validTo && errorClass)}
                    />
                    {!errs.validTo && <p className="mt-1 text-xs text-ink-3">Last day it works. It stops at midnight after this day.</p>}
                  </>
                )}
                <FieldError>{errs.validTo}</FieldError>
              </div>
            </div>
          </Step>

          <Step n={next()} title="How many times can it be used?" hint="A use counts only after a successful payment. Checking a code in the app counts nothing.">
            <div className="space-y-2.5">
              <LimitBox
                title="In total, by everyone"
                error={errs.totalLimit}
                control={
                  <Segmented label="Total uses" value={form.totalMode} onChange={(v) => set('totalMode', v)} options={[{ value: 'none', label: 'No limit' }, { value: 'limit', label: 'Set a limit' }]} />
                }
              >
                {form.totalMode === 'limit' && (
                  <NumberLine value={form.total} onChange={(v) => set('total', v)} invalid={errs.totalLimit} label="Total uses" suffix="uses in total" placeholder="500" />
                )}
              </LimitBox>
              <LimitBox
                title="By each person"
                error={errs.perUserLimit}
                control={
                  <Segmented
                    label="Uses per person"
                    value={form.perMode}
                    onChange={(v) => set('perMode', v)}
                    options={[{ value: 'once', label: 'Once' }, { value: 'limit', label: 'A few times' }, { value: 'none', label: 'No limit' }]}
                  />
                }
              >
                {form.perMode === 'limit' && (
                  <NumberLine value={form.per} onChange={(v) => set('per', v)} invalid={errs.perUserLimit} label="Uses per person" suffix="times per person" placeholder="3" />
                )}
              </LimitBox>
            </div>
            {editing && coupon.usedCount > 0 && (
              <Note className="mt-3">It has been used {coupon.usedCount} {coupon.usedCount === 1 ? 'time' : 'times'} so far. Those uses still count towards the limits.</Note>
            )}
          </Step>

          <Step n={next()} title="Which plans does it work on?">
            <Segmented
              label="Plans"
              value={form.plansMode}
              onChange={(v) => set('plansMode', v)}
              options={[{ value: 'all', label: 'All paid plans' }, { value: 'some', label: 'Only some plans' }]}
            />
            {form.plansMode === 'some' && (
              <div className="mt-3 space-y-3">
                {!plans.length && <p className="text-sm text-ink-3">Loading plans…</p>}
                {AUDIENCES.map((a) => {
                  const group = paidPlans.filter((p) => p.audience === a.value);
                  if (!group.length) return null;
                  return (
                    <div key={a.value}>
                      <p className="mb-1.5 text-xs font-semibold tracking-wider text-ink-3 uppercase">{a.label}</p>
                      <div className="flex flex-wrap gap-2">
                        {group.map((p) => {
                          const on = form.planIds.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className={cn(
                                'inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition select-none',
                                on ? 'border-navy/40 bg-navy-soft font-medium text-navy' : 'border-line-strong text-ink-2 hover:bg-surface-sunk',
                              )}
                            >
                              <input type="checkbox" checked={on} onChange={() => togglePlan(p.id)} className="h-3.5 w-3.5 accent-navy" />
                              {p.name}
                              <span className="text-xs font-normal text-ink-3">
                                {p.archivedAt ? 'archived' : `${formatRupees(p.pricePaise)} ${periodOf(p.billingPeriod).short}`}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <FieldError>{errs.planIds}</FieldError>
          </Step>

          <Step
            n={next()}
            title="Give it to an advocate? (optional)"
            hint="Use this to keep track of whose coupon it is, for example when an advocate shares it with their clients. Anyone with the code can still use it."
          >
            <AdvocatePicker value={form.assignedTo} onChange={(v) => set('assignedTo', v)} invalid={errs.assignedToUserId} />
            {!form.assignedTo && !errs.assignedToUserId && <p className="mt-1.5 text-xs text-ink-3">Leave empty if it isn't anyone's coupon.</p>}
            <FieldError>{errs.assignedToUserId}</FieldError>
            {editing && coupon.assignedTo && !form.assignedTo && (
              <Note className="mt-3">{coupon.assignedTo.name} will no longer be shown as the owner of this coupon. Past uses stay as they are.</Note>
            )}
          </Step>

          <Step n={next()} title="Turn it on?">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 transition hover:bg-surface-sunk">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
              <span>
                <span className="block text-sm font-medium text-ink">People can use this code</span>
                <span className="mt-0.5 block text-xs text-ink-3">Untick to keep it switched off. You can turn it on or off any time.</span>
              </span>
            </label>
          </Step>
        </form>

        <aside className="lg:sticky lg:top-0 lg:self-start">
          <p className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Preview</p>
          <CouponCard coupon={draft} planById={planById} preview />
        </aside>
      </div>
    </Modal>
  );
}

function MoneyInput({ value, onChange, invalid, label, placeholder }) {
  return (
    <div className="relative w-32">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-ink-3">₹</span>
      <input
        type="number" min="1" step="0.01" inputMode="decimal" aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, 'pl-7', invalid && errorClass)}
      />
    </div>
  );
}

function NumberLine({ value, onChange, invalid, label, suffix, placeholder }) {
  return (
    <div className="mt-3 flex items-center gap-2 text-sm text-ink-2">
      <input
        type="number" min="1" inputMode="numeric" aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, 'w-32', invalid && errorClass)}
      />
      <span>{suffix}</span>
    </div>
  );
}

function LimitBox({ title, control, error, children }) {
  return (
    <div className={cn('rounded-xl border p-4', error ? 'border-oxblood/50' : 'border-line')}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-ink">{title}</p>
        {control}
      </div>
      {children}
      <FieldError>{error}</FieldError>
    </div>
  );
}

/* ------------------------------ Page ------------------------------ */

const TIPS = [
  'People type the code in the app when they buy a plan. Capital or small letters both work.',
  'A use counts only when the plan is actually given (payment done, or the coupon made it free). Checking a code, an unpaid order or a failed payment counts nothing.',
  'Giving a coupon to an advocate only tracks whose coupon it is. Anyone with the code can use it, within its rules.',
  'Coupons can’t be deleted. Turning one off stops new uses straight away.',
];

/** Totals for one advocate's coupons, from GET /coupon-redemptions?assignedTo=… */
function AdvocateSummary({ advocate, onOpen }) {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    let alive = true;
    setSummary(null);
    adminApi
      .listAllCouponRedemptions({ assignedTo: advocate.id, limit: 1 })
      .then((res) => alive && setSummary(res?.summary ?? null))
      .catch(() => {}); // the cards still show; the totals stay as "…"
    return () => {
      alive = false;
    };
  }, [advocate.id]);

  const stat = (label, value) => (
    <div>
      <p className="text-xs text-ink-3">{label}</p>
      <p className="text-base font-semibold text-ink">{summary ? value : '…'}</p>
    </div>
  );
  return (
    <div className="mx-4 mb-4 flex flex-col gap-4 rounded-xl bg-brass-soft/60 px-4 py-3 lg:flex-row lg:items-center">
      <p className="text-sm text-ink-2 lg:w-44">
        Coupons given to <span className="font-semibold text-ink">{advocate.name}</span>
      </p>
      <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
        {stat('Coupons given', summary?.couponsGiven)}
        {stat('Times used', Number(summary?.totalRedemptions ?? 0).toLocaleString('en-IN'))}
        {stat('Different people', Number(summary?.uniqueUsers ?? 0).toLocaleString('en-IN'))}
        {stat('Discount given', formatRupees(summary?.totalDiscountGivenPaise))}
      </div>
      <Button variant="secondary" icon={Users} onClick={onOpen}>See who used them</Button>
    </div>
  );
}

export default function Coupons() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, nextCursor, status, moreStatus, error } = useSelector((s) => s.coupons);
  const plans = usePlans();
  const planById = useMemo(() => Object.fromEntries(plans.map((p) => [p.id, p])), [plans]);
  const [active, setActive] = useState('');
  const [q, setQ] = useState('');
  const [given, setGiven] = useState(''); // '' | 'true' | 'false' | 'advocate'
  const [advocate, setAdvocate] = useState(null);
  const [sort, setSort] = useState('newest');
  const [editing, setEditing] = useState(null); // coupon | 'new'
  const [busyId, setBusyId] = useState(null);
  const dq = useDebounced(q.trim());

  const query = useMemo(
    () => compact({
      active,
      q: dq,
      sort,
      assigned: given === 'true' || given === 'false' ? given : '',
      assignedTo: given === 'advocate' ? advocate?.id : '',
      limit: 50,
    }),
    [active, dq, sort, given, advocate],
  );
  const load = () => dispatch(fetchCoupons(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const filtered = Boolean(active || dq || given);

  const toggle = async (c) => {
    setBusyId(c.id);
    try {
      await dispatch(updateCoupon({ id: c.id, patch: { isActive: !c.isActive } })).unwrap();
      dispatch(addToast({ tone: 'success', message: c.isActive ? `${c.code} turned off. It can't be used any more.` : `${c.code} turned on.` }));
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: couponErrorMessage(e) }));
    } finally {
      setBusyId(null);
    }
  };

  const copy = async (c) => {
    try {
      await navigator.clipboard.writeText(c.code);
      dispatch(addToast({ tone: 'success', message: `${c.code} copied.` }));
    } catch {
      dispatch(addToast({ tone: 'error', message: 'Could not copy. Select the code and copy it by hand.' }));
    }
  };

  return (
    <div>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes people can type in the app when they buy a plan."
        actions={<Button icon={Plus} onClick={() => setEditing('new')}>Create a coupon</Button>}
      />

      <Panel>
        <Tabs tabs={TABS} value={active} onChange={setActive} />
        <div className="flex flex-col gap-2 p-4 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative lg:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 32))} placeholder="Find a code" className={cn(inputClass, 'pl-9')} />
          </div>
          <div className="lg:w-64">
            <Select
              aria-label="Given to"
              value={given}
              onChange={(v) => {
                setGiven(v);
                if (v !== 'advocate') setAdvocate(null);
              }}
              emptyLabel="Given to anyone or nobody"
              options={GIVEN_OPTIONS}
            />
          </div>
          {given === 'advocate' && (
            <AdvocatePicker value={advocate} onChange={setAdvocate} placeholder="Find the advocate…" className="lg:w-80" />
          )}
          <div className="flex items-center gap-2 lg:ml-auto">
            <div className="w-44">
              <Select aria-label="Sort" value={sort} onChange={setSort} options={SORTS} />
            </div>
            <Button variant="ghost" icon={RotateCw} onClick={load}>Refresh</Button>
          </div>
        </div>

        {given === 'advocate' && advocate && <AdvocateSummary advocate={advocate} onOpen={() => navigate(`/coupons/given-to/${advocate.id}`, { state: { advocate } })} />}
        {given === 'advocate' && !advocate && (
          <p className="mx-4 mb-4 rounded-xl bg-surface-sunk px-4 py-3 text-sm text-ink-3">
            Type an advocate’s name, email, phone or enrolment number above to see the coupons given to them.
          </p>
        )}

        <div className="px-4 pb-5">
          <ErrorState error={status === 'failed' ? { ...error, message: couponErrorMessage(error) } : null} onRetry={load} className="mb-4" />

          {status === 'loading' && !items.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-surface-sunk" />)}
            </div>
          ) : items.length ? (
            <div className={cn('grid gap-4 transition sm:grid-cols-2 xl:grid-cols-3', status === 'loading' && 'opacity-60')}>
              {items.map((c) => (
                <CouponCard
                  key={c.id}
                  coupon={c}
                  planById={planById}
                  busy={busyId === c.id}
                  onEdit={() => setEditing(c)}
                  onToggle={() => toggle(c)}
                  onCopy={() => copy(c)}
                  onUses={() => navigate(`/coupons/${c.id}/uses`, { state: { coupon: c } })}
                />
              ))}
            </div>
          ) : (
            status !== 'failed' && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-sunk text-ink-3">
                  <TicketPercent className="h-6 w-6" />
                </span>
                <p className="text-sm text-ink-2">{filtered ? 'No coupons match these filters.' : 'No coupons yet.'}</p>
                {!filtered && <Button icon={Plus} onClick={() => setEditing('new')}>Create your first coupon</Button>}
              </div>
            )
          )}
        </div>
        {items.length > 0 && (
          <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreCoupons())} noun="coupons" />
        )}
      </Panel>

      <Panel className="mt-6" title="Good to know">
        <Tips items={TIPS} />
      </Panel>

      {editing && (
        <CouponEditor coupon={editing === 'new' ? null : editing} plans={plans} onClose={() => setEditing(null)} onCreated={load} />
      )}
    </div>
  );
}
