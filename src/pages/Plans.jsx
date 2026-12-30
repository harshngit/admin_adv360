import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Archive, Briefcase, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Infinity as InfinityIcon, Info, Loader2, Lock,
  Minus, Pencil, Plus, RotateCw, UserRound, Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Tabs from '../components/ui/Tabs';
import { errorClass, inputClass } from '../components/ui/FormField';
import { ChoiceCard, IconButton, Note, Segmented, Step, Tips } from '../components/ui/FormSteps';
import { archivePlan, createPlan, fetchPlans, reorderPlans, updatePlan } from '../store/slices/plansSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import {
  AUDIENCES, FEATURE_GROUPS, MAX_LIMIT, MAX_PRICE_PAISE, PERIODS, SUGGESTED_FREE, describeLimit, featuresFor, formatRupees, isOff, periodOf,
  planErrorMessage,
} from '../config/plans';
import { cn } from '../utils/helpers';

const AUDIENCE_ICONS = { client: UserRound, advocate: Briefcase };
const TABS = AUDIENCES.map((a) => ({ value: a.value, label: `Plans for ${a.label.toLowerCase()}` }));

/* ------------------------------ Plan card ------------------------------ */

function LimitLine({ feature, value }) {
  const none = isOff(feature, value);
  const Icon = none ? Minus : value === null || value === undefined ? InfinityIcon : Check;
  return (
    <li className={cn('flex items-start gap-2.5 text-sm', none ? 'text-ink-4' : 'text-ink-2')}>
      <span
        className={cn(
          'mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full',
          none ? 'bg-surface-sunk' : 'bg-green-soft text-green',
        )}
      >
        <Icon className="h-3 w-3" strokeWidth={2.5} />
      </span>
      <span className={cn(none && 'line-through decoration-ink-4/50')}>{describeLimit(feature, value)}</span>
    </li>
  );
}

/** How a plan looks to the admin. `preview` hides the actions (used beside the editor). */
function PlanCard({ plan, preview, busy, onEdit, onToggle, onArchive, onMove, first, last }) {
  const archived = Boolean(plan.archivedAt);
  const period = periodOf(plan.billingPeriod);
  return (
    <article
      className={cn(
        'flex flex-col rounded-2xl border bg-surface shadow-card transition',
        plan.isFree ? 'border-line-strong' : 'border-card-edge',
        !preview && !archived && 'hover:shadow-raised',
        (archived || !plan.isActive) && !preview && 'opacity-75',
      )}
    >
      <div className="flex-1 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-xl leading-tight font-semibold text-ink">{plan.name || 'Untitled plan'}</h3>
          <div className="flex flex-wrap justify-end gap-1.5">
            {plan.isFree && <Badge tone="slate" dot={false}>Free plan</Badge>}
            {archived ? (
              <Badge tone="slate">Archived</Badge>
            ) : (
              !plan.isActive && <Badge tone="amber">Hidden from app</Badge>
            )}
          </div>
        </div>

        <p className="mt-3 flex items-baseline gap-1.5">
          <span className="text-3xl font-semibold tracking-tight text-ink">{plan.isFree ? '₹0' : formatRupees(plan.pricePaise)}</span>
          <span className="text-sm text-ink-3">{plan.isFree ? 'always free' : period.short}</span>
        </p>
        {plan.description && <p className="mt-2 text-sm leading-6 text-ink-3">{plan.description}</p>}

        {FEATURE_GROUPS.map((g) => {
          const list = featuresFor(plan.audience).filter((f) => f.group === g.value);
          if (!list.length) return null;
          return (
            <div key={g.value} className="mt-4 border-t border-line pt-4">
              {g.value !== 'everyday' && <p className="mb-2 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">Court data</p>}
              <ul className="space-y-2">
                {list.map((f) => (
                  <LimitLine key={f.key} feature={f} value={plan.entitlements?.[f.key]} />
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {!preview && (
        <div className="flex items-center gap-1 border-t border-line px-3 py-2.5">
          <span className="mr-auto flex items-center gap-1.5 px-2 text-xs text-ink-3" title="People on this plan right now">
            <Users className="h-3.5 w-3.5" />
            {plan.isFree ? 'Everyone without a paid plan' : `${plan.activeSubscribers ?? 0} on this plan`}
          </span>
          {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin text-ink-3" />}
          {!archived && (
            <>
              <IconButton label="Show earlier in the app" icon={ChevronLeft} disabled={busy || first} onClick={() => onMove(-1)} />
              <IconButton label="Show later in the app" icon={ChevronRight} disabled={busy || last} onClick={() => onMove(1)} />
              {!plan.isFree && (
                <>
                  <IconButton
                    label={plan.isActive ? 'Hide from the app' : 'Show in the app'}
                    icon={plan.isActive ? EyeOff : Eye}
                    disabled={busy}
                    onClick={onToggle}
                  />
                  <IconButton label="Archive (stop selling for good)" icon={Archive} disabled={busy} onClick={onArchive} danger />
                </>
              )}
              <Button variant="secondary" icon={Pencil} onClick={onEdit} disabled={busy} className="ml-1 px-3 py-1.5">
                Edit
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

/* ------------------------------ Editor ------------------------------ */

const MODES = [
  { value: 'limit', label: 'Set a limit' },
  { value: 'unlimited', label: 'Unlimited' },
  { value: 'none', label: 'Not included' },
];
// For keys where blank means OFF there is no "Unlimited": give a number to switch them on.
const BLANK_OFF_MODES = MODES.filter((m) => m.value !== 'unlimited');

function LimitRow({ feature, limit, onChange, error }) {
  const locked = feature.locked !== undefined;
  return (
    <div className={cn('rounded-xl border p-4', error ? 'border-oxblood/50' : 'border-line')}>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
            {feature.label}
            {locked && <Lock className="h-3.5 w-3.5 text-ink-3" />}
            {feature.price && <Badge tone="amber" dot={false}>{feature.price}</Badge>}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-ink-3">
            {feature.help}
            {feature.blankOff && <span className="font-medium text-ink-2"> Off unless you set a number.</span>}
          </p>
        </div>
        {locked ? (
          <span className="shrink-0 rounded-lg bg-surface-sunk px-3 py-1.5 text-sm font-medium text-ink-2">Fixed at 0</span>
        ) : (
          <Segmented
            label={feature.label}
            options={feature.blankOff ? BLANK_OFF_MODES : MODES}
            value={limit.mode}
            onChange={(mode) => onChange({ ...limit, mode })}
          />
        )}
      </div>
      {!locked && limit.mode === 'limit' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
          <input
            type="number"
            min="1"
            max={MAX_LIMIT}
            inputMode="numeric"
            aria-label={`${feature.label} limit`}
            value={limit.value}
            onChange={(e) => onChange({ ...limit, value: e.target.value })}
            placeholder="e.g. 10"
            className={cn(inputClass, 'w-32', error && errorClass)}
          />
          <span>{[feature.unit ? feature.unit : feature.noun, feature.per].filter(Boolean).join(' ')}</span>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-oxblood">{error}</p>}
    </div>
  );
}

export function limitsOf(plan, audience) {
  return Object.fromEntries(
    featuresFor(audience).map((f) => {
      if (f.locked !== undefined) return [f.key, { mode: 'none', value: '' }];
      if (!plan) return [f.key, { mode: f.blankOff ? 'none' : 'limit', value: '' }];
      const v = plan.entitlements?.[f.key];
      if (isOff(f, v)) return [f.key, { mode: 'none', value: '' }];
      if (v === null || v === undefined) return [f.key, { mode: 'unlimited', value: '' }];
      return [f.key, { mode: 'limit', value: String(v) }];
    }),
  );
}

const toForm = (plan, audience) => ({
  audience: plan?.audience ?? audience,
  name: plan?.name ?? '',
  description: plan?.description ?? '',
  price: plan && !plan.isFree ? String(plan.pricePaise / 100) : '',
  billingPeriod: plan?.billingPeriod ?? 'monthly',
  isActive: plan?.isActive ?? true,
  limits: limitsOf(plan, plan?.audience ?? audience),
});

/**
 * The full entitlements object to save. The API replaces the whole set on every save, so keys this form
 * doesn't show (set elsewhere, or added on the server later) are carried over unchanged.
 */
export const entitlementsOf = (form, plan) => {
  const shown = new Set(featuresFor(form.audience).map((f) => f.key));
  const keep = plan?.audience === form.audience
    ? Object.fromEntries(Object.entries(plan.entitlements || {}).filter(([k]) => !shown.has(k)))
    : {};
  const fromForm = Object.fromEntries(
    featuresFor(form.audience).map((f) => {
      const l = form.limits[f.key];
      if (f.locked !== undefined) return [f.key, f.locked];
      // NaN = a limit not typed yet (validation stops it before sending). Off is sent as 0, never blank.
      return [f.key, l.mode === 'unlimited' ? null : l.mode === 'none' ? 0 : l.value === '' ? NaN : Number(l.value)];
    }),
  );
  return { ...keep, ...fromForm };
};

/** Same limits? For blank-means-off keys, blank and 0 are both "off". */
const norm = (f, v) => (isOff(f, v) ? 0 : v ?? null);
export const sameEntitlements = (a, b, audience) => featuresFor(audience).every((f) => norm(f, a[f.key]) === norm(f, b[f.key]));

function PlanEditor({ plan, audience, onClose }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => toForm(plan, audience));
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isFree = Boolean(plan?.isFree);
  const editing = Boolean(plan);

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };
  const setLimit = (key, v) => {
    setForm((p) => ({ ...p, limits: { ...p.limits, [key]: v } }));
    const path = `entitlements.${key}`;
    if (errs[path]) setErrs((p) => ({ ...p, [path]: undefined }));
  };
  // The API reports price errors on `pricePaise`.
  const setPrice = (v) => {
    setForm((p) => ({ ...p, price: v }));
    if (errs.pricePaise) setErrs((p) => ({ ...p, pricePaise: undefined }));
  };
  const setAudience = (a) => setForm((p) => ({ ...p, audience: a, limits: limitsOf(null, a) }));

  const pricePaise = Math.round(Number(form.price) * 100);
  const draft = {
    ...plan,
    name: form.name.trim(),
    description: form.description.trim() || null,
    audience: form.audience,
    pricePaise: isFree ? 0 : Number.isFinite(pricePaise) ? pricePaise : 0,
    billingPeriod: form.billingPeriod,
    isFree,
    isActive: form.isActive,
    archivedAt: null,
    entitlements: entitlementsOf(form, plan),
  };
  const applySuggested = () => {
    setForm((p) => ({ ...p, limits: limitsOf({ entitlements: SUGGESTED_FREE[p.audience] }, p.audience) }));
    setErrs((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('entitlements.'))));
  };

  const subscribers = plan?.activeSubscribers ?? 0;
  const priceChanged = editing && !isFree && pricePaise !== plan.pricePaise;
  const limitsChanged = editing && !sameEntitlements(draft.entitlements, plan.entitlements, form.audience);

  const validate = () => {
    const local = {};
    const name = form.name.trim();
    if (!name) local.name = 'Give the plan a name people will see in the app.';
    else if (name.length > 80) local.name = 'Keep the name to 80 characters or fewer.';
    if (form.description.length > 1000) local.description = 'Keep the description to 1000 characters or fewer.';
    if (!isFree) {
      const r = Number(form.price);
      if (form.price.trim() === '' || !Number.isFinite(r) || r <= 0) local.pricePaise = 'Enter a price above ₹0. Every account already has the Free plan.';
      else if (Math.round(r * 100) > MAX_PRICE_PAISE) local.pricePaise = 'The highest price allowed is ₹10,00,000.';
      else if (Math.abs(r * 100 - Math.round(r * 100)) > 1e-6) local.pricePaise = 'Use at most 2 digits after the decimal point (paise).';
    }
    featuresFor(form.audience).forEach((f) => {
      const l = form.limits[f.key];
      if (f.locked !== undefined || l.mode !== 'limit') return;
      const n = Number(l.value);
      if (l.value === '' || !Number.isInteger(n) || n < 1 || n > MAX_LIMIT) {
        local[`entitlements.${f.key}`] = f.blankOff
          ? 'Type a whole number from 1 to 10,00,000, or choose Not included.'
          : 'Type a whole number from 1 to 10,00,000, or choose Unlimited / Not included.';
      }
    });
    return local;
  };

  const submit = async (e) => {
    e.preventDefault();
    const local = validate();
    setErrs(local);
    if (Object.keys(local).length) {
      setError({ message: 'A few things need fixing. They are marked in red below.' });
      return undefined;
    }
    setError(null);

    let body;
    if (!editing) {
      body = {
        name: draft.name, description: draft.description, pricePaise, billingPeriod: form.billingPeriod,
        audience: form.audience, entitlements: draft.entitlements, isActive: form.isActive,
      };
    } else {
      body = {};
      if (draft.name !== plan.name) body.name = draft.name;
      if (draft.description !== (plan.description ?? null)) body.description = draft.description;
      if (priceChanged) body.pricePaise = pricePaise;
      if (!isFree && form.billingPeriod !== plan.billingPeriod) body.billingPeriod = form.billingPeriod;
      if (!isFree && form.isActive !== plan.isActive) body.isActive = form.isActive;
      if (limitsChanged) body.entitlements = draft.entitlements;
      if (!Object.keys(body).length) return onClose();
    }

    setBusy(true);
    try {
      if (editing) await dispatch(updatePlan({ id: plan.id, patch: body })).unwrap();
      else await dispatch(createPlan(body)).unwrap();
      dispatch(addToast({
        tone: 'success',
        message: editing
          ? `${draft.name} saved.`
          : `${draft.name} created${form.isActive ? ' and is now in the app' : '. It stays hidden until you show it'}.`,
      }));
      onClose();
    } catch (err) {
      setErrs(fieldErrors(err));
      setError({ ...err, message: err.fields?.length ? 'A few things need fixing. They are marked in red below.' : planErrorMessage(err) });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const audienceInfo = AUDIENCES.find((a) => a.value === form.audience);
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
      // Say which audience: both Free plans are just called "Free".
      title={editing ? `Edit ${plan.name} (${AUDIENCES.find((a) => a.value === plan.audience)?.single ?? ''} plan)` : 'Create a new plan'}
      subtitle={
        isFree
          ? 'This is the plan everyone starts on. You can change its name, description and what it includes.'
          : editing
            ? 'Change anything below. The card on the right shows how the plan will read.'
            : 'Fill in the steps below. The card on the right shows how the plan will read.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="plan-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Save changes' : 'Create plan'}
          </Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form id="plan-form" onSubmit={submit} noValidate className="space-y-6">
          <ErrorState error={error} />

          {!editing && (
            <Step n={next()} title="Who is this plan for?" hint="This can't be changed later.">
              <div role="radiogroup" className="flex flex-col gap-2 sm:flex-row">
                {AUDIENCES.map((a) => (
                  <ChoiceCard
                    key={a.value}
                    selected={form.audience === a.value}
                    onClick={() => setAudience(a.value)}
                    icon={AUDIENCE_ICONS[a.value]}
                    title={a.label}
                    text={a.blurb}
                  />
                ))}
              </div>
            </Step>
          )}

          <Step n={next()} title="Name and describe it" hint="Shown to people in the app, so keep it short and clear.">
            <div className="space-y-3">
              <div>
                <label htmlFor="plan-name" className="mb-1.5 block text-sm font-medium text-ink-2">Plan name</label>
                <input
                  id="plan-name"
                  value={form.name}
                  maxLength={80}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder="e.g. Basic, Plus, Practice"
                  className={cn(inputClass, errs.name && errorClass)}
                />
                {errs.name && <p className="mt-1 text-xs text-oxblood">{errs.name}</p>}
              </div>
              <div>
                <label htmlFor="plan-desc" className="mb-1.5 block text-sm font-medium text-ink-2">
                  Short description <span className="font-normal text-ink-3">(optional)</span>
                </label>
                <textarea
                  id="plan-desc"
                  rows={2}
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="e.g. More requests and storage"
                  className={cn(inputClass, errs.description && errorClass)}
                />
                {errs.description && <p className="mt-1 text-xs text-oxblood">{errs.description}</p>}
              </div>
            </div>
          </Step>

          <Step
            n={next()}
            title="Set the price"
            hint={isFree ? undefined : 'Type the amount in rupees, as people will pay it.'}
          >
            {isFree ? (
              <p className="flex items-center gap-2 rounded-xl bg-surface-sunk px-4 py-3 text-sm text-ink-2">
                <Lock className="h-4 w-4 text-ink-3" /> The Free plan always costs ₹0.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="plan-price" className="mb-1.5 block text-sm font-medium text-ink-2">Price</label>
                  <div className="relative w-48">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-ink-3">₹</span>
                    <input
                      id="plan-price"
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      value={form.price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="199"
                      className={cn(inputClass, 'pl-7', errs.pricePaise && errorClass)}
                    />
                  </div>
                  {errs.pricePaise && <p className="mt-1 text-xs text-oxblood">{errs.pricePaise}</p>}
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-medium text-ink-2">How often do people pay?</p>
                  <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
                    {PERIODS.map((p) => (
                      <ChoiceCard
                        key={p.value}
                        selected={form.billingPeriod === p.value}
                        onClick={() => set('billingPeriod', p.value)}
                        title={p.label}
                        text={p.blurb}
                      />
                    ))}
                  </div>
                </div>
                {priceChanged && subscribers > 0 && (
                  <Note>
                    The new price is for new purchases only. The {subscribers} {subscribers === 1 ? 'person' : 'people'} already on this
                    plan keep what they paid.
                  </Note>
                )}
              </div>
            )}
          </Step>

          <Step
            n={next()}
            title="Choose what's included"
            hint={`For each feature: set how many a ${audienceInfo.single} gets, make it unlimited, or leave it out. When someone reaches a limit, the app shows them an upgrade message.`}
          >
            {isFree && (
              <div className="mb-4 flex flex-col gap-3 rounded-xl border border-navy/20 bg-navy-soft/50 p-4 sm:flex-row sm:items-center">
                <p className="flex-1 text-sm text-ink-2">
                  Not sure what to give? Use the suggested Free limits
                  {form.audience === 'advocate'
                    ? '. With them, a free advocate who uses everything costs about ₹40–50 a month, and the ₹33-a-day budget covers about 20 such advocates.'
                    : ' (5 consultation requests and 3 open requests a month, 500 MB of storage).'}
                </p>
                <Button variant="secondary" onClick={applySuggested} className="shrink-0">Fill in suggested Free limits</Button>
              </div>
            )}
            <div className="space-y-5">
              {FEATURE_GROUPS.map((g) => {
                const list = featuresFor(form.audience).filter((f) => f.group === g.value);
                if (!list.length) return null;
                return (
                  <section key={g.value}>
                    <h4 className="text-xs font-semibold tracking-wider text-ink-3 uppercase">{g.label}</h4>
                    {g.hint && <p className="mt-0.5 text-xs text-ink-3">{g.hint}</p>}
                    <div className="mt-2 space-y-2.5">
                      {list.map((f) => (
                        <LimitRow
                          key={f.key}
                          feature={f}
                          limit={form.limits[f.key]}
                          onChange={(v) => setLimit(f.key, v)}
                          error={errs[`entitlements.${f.key}`]}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
            {form.audience === 'client' && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-sunk px-3.5 py-3 text-xs leading-5 text-ink-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Clients have only these three limits. <span className="font-medium text-ink-2">Court data</span> (linked cases, refreshes, searches,
                  order PDFs, acts, AI summaries, FIR copies), <span className="font-medium text-ink-2">video posts</span>, active cases, job posts and proxy
                  requests are advocate features: set them on the <span className="font-medium text-ink-2">Plans for advocates</span> tab.
                </span>
              </p>
            )}
            <p className="mt-3 text-xs text-ink-3">
              SOS and Call 112 are always free for everyone and are never part of a plan. Video calls and call recordings will appear here once the app has them.
            </p>
            {limitsChanged && (
              <Note className="mt-3">
                Limit changes apply straight away to {isFree ? 'everyone without a paid plan' : `all ${subscribers} people on this plan`}.
              </Note>
            )}
          </Step>

          {!isFree && (
            <Step n={next()} title="Show it in the app?">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 transition hover:bg-surface-sunk">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => set('isActive', e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-navy"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">People can see and buy this plan</span>
                  <span className="mt-0.5 block text-xs text-ink-3">
                    Untick to keep it hidden while you get it ready. You can show or hide it any time.
                  </span>
                </span>
              </label>
            </Step>
          )}
        </form>

        <aside className="lg:sticky lg:top-0 lg:self-start">
          <p className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">Preview</p>
          <PlanCard plan={draft} preview />
          <p className="mt-3 text-xs leading-5 text-ink-3">
            {draft.name || 'This plan'} is for {audienceInfo.label.toLowerCase()}
            {isFree ? ' and costs nothing.' : ` and costs ${formatRupees(draft.pricePaise)} ${periodOf(form.billingPeriod).label.toLowerCase()}.`}
            {!form.isActive && !isFree && ' It will stay hidden from the app for now.'}
          </p>
        </aside>
      </div>
    </Modal>
  );
}

/* ------------------------------ Page ------------------------------ */

const TIPS = [
  'Every account starts on the Free plan. It cannot be hidden, archived or given a price.',
  'Changing a price only affects new purchases. People who already bought keep what they paid.',
  'Changing what a plan includes applies straight away to everyone on it.',
  'Hiding a plan takes it out of the app for now. Archiving stops it for good and cannot be undone. People who already bought it keep it until it ends.',
];

export default function Plans() {
  const dispatch = useDispatch();
  const { items, status, error, params } = useSelector((s) => s.plans);
  const [audience, setAudience] = useState(params.audience || 'client');
  const [showArchived, setShowArchived] = useState(Boolean(params.includeArchived));
  const [editing, setEditing] = useState(null); // plan | 'new'
  const [archiving, setArchiving] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const query = useMemo(() => ({ audience, includeArchived: showArchived }), [audience, showArchived]);
  const load = () => dispatch(fetchPlans(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  const shown = items.filter((p) => p.audience === audience); // hides the other tab's plans while switching
  const live = shown.filter((p) => !p.archivedAt);
  const archived = shown.filter((p) => p.archivedAt);
  const audienceLabel = AUDIENCES.find((a) => a.value === audience).label.toLowerCase();

  const run = async (planId, thunk, message) => {
    setBusyId(planId);
    try {
      await dispatch(thunk).unwrap();
      if (message) dispatch(addToast({ tone: 'success', message }));
    } catch (e) {
      dispatch(addToast({ tone: 'error', message: planErrorMessage(e) }));
    } finally {
      setBusyId(null);
    }
  };

  const move = (plan, dir) => {
    const ids = live.map((p) => p.id);
    const i = ids.indexOf(plan.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run(plan.id, reorderPlans(ids));
  };

  const toggle = (plan) =>
    run(
      plan.id,
      updatePlan({ id: plan.id, patch: { isActive: !plan.isActive } }),
      plan.isActive ? `${plan.name} is now hidden from the app.` : `${plan.name} is now visible in the app.`,
    );

  const confirmArchive = () => {
    const plan = archiving;
    setArchiving(null);
    run(plan.id, archivePlan(plan.id), `${plan.name} archived. It can no longer be bought.`);
  };

  const card = (plan, i) => (
    <PlanCard
      key={plan.id}
      plan={plan}
      busy={busyId === plan.id}
      first={i === 0}
      last={i === live.length - 1}
      onEdit={() => setEditing(plan)}
      onToggle={() => toggle(plan)}
      onArchive={() => setArchiving(plan)}
      onMove={(dir) => move(plan, dir)}
    />
  );

  return (
    <div>
      <PageHeader
        title="Plans & pricing"
        subtitle="Decide what people can buy in the app, what it costs and what each plan includes."
        actions={<Button icon={Plus} onClick={() => setEditing('new')}>Create a plan</Button>}
      />

      <Panel>
        <Tabs tabs={TABS} value={audience} onChange={setAudience} />
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <p className="text-sm text-ink-3">
            Plans appear in the app in this order, left to right. Use the arrows on a card to move it.
          </p>
          <div className="flex items-center gap-2 sm:ml-auto">
            <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-ink-2">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-4 w-4 accent-navy" />
              Show archived plans
            </label>
            <Button variant="ghost" icon={RotateCw} onClick={load}>Refresh</Button>
          </div>
        </div>

        <div className="px-4 pb-5">
          <ErrorState error={status === 'failed' ? { ...error, message: planErrorMessage(error) } : null} onRetry={load} className="mb-4" />

          {status === 'loading' && !shown.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-surface-sunk" />)}
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {live.map(card)}
                <button
                  type="button"
                  onClick={() => setEditing('new')}
                  className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong p-6 text-ink-3 transition hover:border-navy/40 hover:bg-navy-soft/40 hover:text-navy"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-sunk">
                    <Plus className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-medium">Add a plan for {audienceLabel}</span>
                </button>
              </div>

              {showArchived && (
                <div className="mt-8">
                  <h2 className="mb-1 text-sm font-semibold text-ink">Archived plans</h2>
                  <p className="mb-3 text-xs text-ink-3">
                    These can't be bought or changed any more. To sell one again, create a new plan.
                  </p>
                  {archived.length ? (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{archived.map(card)}</div>
                  ) : (
                    <p className="rounded-xl bg-surface-sunk px-4 py-3 text-sm text-ink-3">No archived plans for {audienceLabel}.</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </Panel>

      <Panel className="mt-6" title="Good to know">
        <Tips items={TIPS} />
      </Panel>

      {editing && <PlanEditor plan={editing === 'new' ? null : editing} audience={audience} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={Boolean(archiving)}
        title={`Archive ${archiving?.name ?? 'plan'}?`}
        message={`It disappears from the app and can't be bought any more. People who already bought it keep it until it ends. This can't be undone — to sell it again you'd create a new plan.`}
        confirmLabel="Archive plan"
        onConfirm={confirmArchive}
        onClose={() => setArchiving(null)}
      />
    </div>
  );
}
