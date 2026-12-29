import { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { AlertTriangle, Loader2, RotateCcw, RotateCw, Save } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import { errorClass, inputClass } from '../components/ui/FormField';
import { Segmented } from '../components/ui/FormSteps';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { formatRupees } from '../config/plans';
import { formatIstDateTime } from '../config/coupons';
import {
  PRICE_TIER_LABEL, PROVIDER_LABEL, SETTING_GROUPS, SETTING_KEYS, TRIGGER_LABEL, courtDataErrorMessage, endpointLabel,
} from '../config/courtData';
import { cn } from '../utils/helpers';

const num = (v) => Number(v ?? 0);
const count = (v) => num(v).toLocaleString('en-IN');

/** Value shown in an input: paise → rupees for money. */
const toInput = (f, v) => (v == null ? '' : f.kind === 'money' ? String(v / 100) : String(v));
/** Input → API value; '' means "no override" (sent as null). */
const fromInput = (f, s) => {
  if (s === '' || s == null) return null;
  if (f.kind === 'select') return s;
  return f.kind === 'money' ? Math.round(Number(s) * 100) : Number(s);
};
const display = (f, v) => {
  if (v == null) return '—';
  if (f.kind === 'money') return formatRupees(v);
  if (f.kind === 'select') return f.options.find((o) => o.value === v)?.label ?? v;
  return `${v}${f.unit === '%' ? '%' : ` ${f.unit}`}`;
};

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl bg-surface-sunk px-4 py-3">
      <p className="text-xs text-ink-3">{label}</p>
      <p className={cn('mt-0.5 text-lg font-semibold', tone || 'text-ink')}>{value}</p>
      {sub && <p className="text-xs text-ink-3">{sub}</p>}
    </div>
  );
}

/** Today's budget: how much is used, the share kept for automatic checks, and alerts. */
function BudgetCard({ b }) {
  const cap = num(b.capPaise);
  const used = num(b.committedPaise);
  const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : 0;
  const jobCap = num(b.jobCapPaise);
  const jobPct = jobCap ? Math.min(100, Math.round((num(b.jobCommittedPaise) / jobCap) * 100)) : 0;
  const bar = pct >= 100 ? 'bg-oxblood' : pct >= 80 ? 'bg-amber' : 'bg-green';
  return (
    <Panel title="Today’s budget" subtitle={`India day ${b.day} · resets ${formatIstDateTime(b.resetsAt)}`}>
      <div className="space-y-4 px-5 pb-5">
        {(b.alerted100At || b.alerted80At) && (
          <p className={cn('flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm', b.alerted100At ? 'bg-oxblood-soft text-oxblood' : 'bg-amber-soft text-amber')}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {b.alerted100At
              ? `The budget ran out at ${formatIstDateTime(b.alerted100At)}. Paid court data is paused until it resets; saved copies still show.`
              : `80% of the budget was used by ${formatIstDateTime(b.alerted80At)}.`}
          </p>
        )}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="text-ink-2">
              <span className="text-xl font-semibold text-ink">{formatRupees(used)}</span> of {formatRupees(cap)} used
            </span>
            <span className="font-medium text-ink">{formatRupees(b.leftPaise)} left</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-sunk">
            <div className={cn('h-full rounded-full transition-all', bar)} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-ink-3">
            “Used” includes calls in progress ({formatRupees(used - num(b.chargedPaise))} reserved) and charged calls ({formatRupees(b.chargedPaise)}).
          </p>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-ink-3">
            <span>Automatic checks ({b.jobSharePct}% of the budget)</span>
            <span>{formatRupees(b.jobCommittedPaise)} of {formatRupees(jobCap)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunk">
            <div className="h-full rounded-full bg-navy" style={{ width: `${jobPct}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Calls today" value={count(b.calls)} />
          <Stat label="Charged" value={count(b.chargedCalls)} />
          <Stat label="Refused (no budget)" value={count(b.refusedCalls)} tone={num(b.refusedCalls) ? 'text-oxblood' : null} />
        </div>
      </div>
    </Panel>
  );
}

/** Spending today or this month: by endpoint and by who triggered it. */
function Spending({ usage }) {
  const [period, setPeriod] = useState('today');
  const p = usage[period] || {};
  const rows = [...(p.byEndpoint || [])].sort((a, b) => num(b.paise) - num(a.paise));
  // byTrigger: { job: n | { paise, calls }, user: … }
  const triggers = Object.entries(p.byTrigger || {}).map(([k, v]) => ({ key: k, paise: typeof v === 'object' ? num(v.paise) : num(v), calls: typeof v === 'object' ? v.calls : null }));
  return (
    <Panel
      title="Spending"
      subtitle={period === 'month' && p.from ? `Since ${p.from}` : 'Today, India time'}
      action={<Segmented label="Period" value={period} onChange={setPeriod} options={[{ value: 'today', label: 'Today' }, { value: 'month', label: 'This month' }]} />}
    >
      <div className="space-y-4 px-5 pb-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Spent" value={formatRupees(p.spentPaise)} />
          <Stat label="Answered from saved copies" value={p.cacheHitPct == null ? '—' : `${Math.round(p.cacheHitPct)}%`} sub="No charge for these" />
          {triggers.slice(0, 2).map((t) => (
            <Stat key={t.key} label={TRIGGER_LABEL[t.key] || t.key} value={formatRupees(t.paise)} sub={t.calls != null ? `${count(t.calls)} calls` : null} />
          ))}
        </div>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-120 text-sm">
            <thead className="bg-surface-sunk/60 text-left text-xs font-medium text-ink-3">
              <tr>
                <th className="px-4 py-2.5">What was asked</th>
                <th className="px-4 py-2.5 text-right">Requests</th>
                <th className="px-4 py-2.5 text-right">From saved copy</th>
                <th className="px-4 py-2.5 text-right">Asked eCourts</th>
                <th className="px-4 py-2.5 text-right">Charged</th>
                <th className="px-4 py-2.5 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length ? (
                rows.map((r) => (
                  <tr key={r.endpoint}>
                    <td className="px-4 py-2.5">
                      <p className="text-ink">{endpointLabel(r.endpoint)}</p>
                      <p className="font-mono text-[11px] text-ink-4">{r.endpoint}</p>
                    </td>
                    <td className="px-4 py-2.5 text-right text-ink-2">{count(r.calls)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-2">{count(r.cacheHits)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-2">{count(r.providerCalls)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-2">{count(r.chargedCalls)}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-ink">{formatRupees(r.paise)}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-3">No court data requests {period === 'today' ? 'today' : 'this month'}.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {period === 'month' && (
          <p className="text-xs text-ink-3">Compare this month’s spend with the balance on the eCourtsIndia account. Every call’s request id is kept in our log.</p>
        )}
      </div>
    </Panel>
  );
}

/** One setting row: the value in use, the server default, and an input to override it. */
function SettingRow({ f, settings, value, onChange, error }) {
  const override = settings.overrides?.[f.key];
  const def = settings.envDefaults?.[f.key];
  const typed = value !== toInput(f, override);
  const hasOverride = value !== '';
  return (
    <div className="grid gap-2 py-4 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-6">
      <div>
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
          {f.label}
          {override != null && !typed && <Badge tone="blue" dot={false}>Changed here</Badge>}
          {typed && <Badge tone="amber" dot={false}>Not saved yet</Badge>}
        </p>
        {f.help && <p className="mt-0.5 text-xs leading-5 text-ink-3">{f.help}</p>}
        <p className="mt-1 text-xs text-ink-3">
          In use now: <span className="font-medium text-ink-2">{display(f, settings.effective?.[f.key])}</span> · server default: {display(f, def)}
        </p>
      </div>
      <div>
        <div className="flex items-center gap-2">
          {/* min-w-0: let the box shrink to its column, so long labels are cut with … instead of widening the page */}
          {f.kind === 'select' ? (
            <div className="min-w-0 flex-1">
              <Select value={value} onChange={onChange} emptyLabel={`Server default (${def ?? '—'})`} options={f.options} aria-label={f.label} />
            </div>
          ) : (
            <div className="relative min-w-0 flex-1">
              {f.kind === 'money' && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-3">₹</span>}
              <input
                type="number"
                inputMode="decimal"
                min={f.kind === 'money' ? 0 : f.min}
                max={f.kind === 'money' ? f.max / 100 : f.max}
                step={f.kind === 'money' ? '0.01' : '1'}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={`Default: ${toInput(f, def) || '—'}`}
                aria-label={f.label}
                className={cn(inputClass, f.kind === 'money' && 'pl-7', f.unit && 'pr-16', error && errorClass)}
              />
              {f.unit && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-3">{f.unit}</span>}
            </div>
          )}
          {hasOverride && f.kind !== 'select' && (
            <button
              type="button"
              onClick={() => onChange('')}
              title="Use the server default"
              aria-label={`${f.label}: use the server default`}
              className="rounded-md p-2 text-ink-3 transition hover:bg-surface-sunk hover:text-ink"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-oxblood">{error}</p>}
      </div>
    </div>
  );
}

function validate(form) {
  const e = {};
  SETTING_GROUPS.flatMap((g) => g.fields).forEach((f) => {
    const s = form[f.key];
    if (s === '' || f.kind === 'select') return;
    const v = fromInput(f, s);
    if (!Number.isFinite(v) || !Number.isInteger(v)) e[f.key] = f.kind === 'money' ? 'Type an amount in rupees (up to 2 decimals).' : 'Type a whole number.';
    else if (v < f.min || v > f.max) e[f.key] = f.kind === 'money' ? `From ₹0 to ${formatRupees(f.max)}.` : `From ${f.min} to ${f.max}.`;
  });
  return e;
}

export default function CourtDataSettings() {
  const dispatch = useDispatch();
  const [settings, setSettings] = useState(null);
  const [usage, setUsage] = useState(null);
  const [form, setForm] = useState({});
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fieldOf = useMemo(() => Object.fromEntries(SETTING_GROUPS.flatMap((g) => g.fields).map((f) => [f.key, f])), []);
  const fill = (s) => {
    setSettings(s);
    setForm(Object.fromEntries(SETTING_KEYS.map((k) => [k, toInput(fieldOf[k], s.overrides?.[k])])));
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, u] = await Promise.all([adminApi.getCourtDataSettings(), adminApi.getCourtDataUsage()]);
      fill(s);
      setUsage(u);
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, []);

  const changed = settings ? SETTING_KEYS.filter((k) => form[k] !== toInput(fieldOf[k], settings.overrides?.[k])) : [];

  const save = async () => {
    const local = validate(form);
    setErrs(local);
    if (Object.keys(local).length) return;
    // Only the keys that changed; '' = back to the server default (null).
    const patch = Object.fromEntries(changed.map((k) => [k, fromInput(fieldOf[k], form[k])]));
    setSaving(true);
    try {
      fill(await adminApi.updateCourtDataSettings(patch));
      dispatch(addToast({ tone: 'success', message: 'Court data settings saved. They apply straight away.' }));
      adminApi.getCourtDataUsage().then(setUsage).catch(() => {}); // budget numbers may change
    } catch (e) {
      const p = toErrorPayload(e);
      setErrs(fieldErrors(p));
      dispatch(addToast({ tone: 'error', message: courtDataErrorMessage(p) }));
    } finally {
      setSaving(false);
    }
  };

  const provider = settings && (PROVIDER_LABEL[settings.provider] || { label: settings.provider, tone: 'slate' });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Court data & cost"
        subtitle="Live case data comes from eCourts through eCourtsIndia, which charges per request. Set the daily budget and how often cases are checked."
        actions={<Button variant="secondary" icon={RotateCw} onClick={load} disabled={loading}>Refresh</Button>}
      />

      {error && <ErrorState error={{ ...error, message: courtDataErrorMessage(error) }} onRetry={load} />}
      {loading && !settings && <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}

      {settings && (
        <>
          {/* Server switches: read-only here */}
          <Panel>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-sm">
              <span className="flex items-center gap-2 text-ink-3">Court data <Badge tone={provider.tone}>{provider.label}</Badge></span>
              <span className="flex items-center gap-2 text-ink-3">Billing <span className="font-medium text-ink-2">{PRICE_TIER_LABEL[settings.priceTier] || settings.priceTier}</span></span>
              <span className="flex items-center gap-2 text-ink-3">AI order summaries <Badge tone={settings.flags?.orderAi ? 'green' : 'slate'}>{settings.flags?.orderAi ? 'On' : 'Off'}</Badge></span>
              <span className="flex items-center gap-2 text-ink-3">FIR copies <Badge tone={settings.flags?.firPdf ? 'green' : 'slate'}>{settings.flags?.firPdf ? 'On' : 'Off'}</Badge></span>
              <span className="text-xs text-ink-4 lg:ml-auto">These switches are set on the server and can’t be changed here.</span>
            </div>
          </Panel>

          {usage && (
            // minmax(0,1fr): one column that never grows wider than the screen (the table scrolls inside its box instead).
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <BudgetCard b={usage.budget || {}} />
              <Spending usage={usage} />
            </div>
          )}

          {usage && (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
              <Panel title="Linked cases" subtitle="Cases advocates have linked to eCourts">
                <div className="grid grid-cols-2 gap-3 px-5 pb-5">
                  <Stat label="Active links" value={count(usage.links?.activeLinks)} />
                  <Stat label="Different case numbers (CNR)" value={count(usage.links?.linkedCnrs)} />
                  <Stat label="Saved copies" value={count(usage.links?.snapshots)} />
                  <Stat label="Refreshes waiting" value={count(usage.links?.pendingRefreshes)} />
                </div>
              </Panel>
              <Panel title="Most paid refreshes this month" subtitle="Who tapped “Refresh” most when it cost money">
                {usage.topUsers?.length ? (
                  <ul className="divide-y divide-line px-5 pb-3">
                    {usage.topUsers.map((u, i) => (
                      <li key={u.userId || i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="min-w-0 truncate text-ink">{u.name || 'Unnamed user'}</span>
                        <span className="shrink-0 text-ink-3">
                          {count(u.paidTaps)} taps · <span className="font-medium text-ink">{formatRupees(u.paise)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 pb-5 text-sm text-ink-3">No paid refreshes this month.</p>
                )}
              </Panel>
            </div>
          )}

          <Panel
            title="Settings"
            subtitle={`Leave a box empty to use the server default. Changes apply straight away, no deploy needed.${settings.updatedAt ? ` Last changed ${formatIstDateTime(settings.updatedAt)}.` : ''}`}
            action={
              <Button icon={saving ? undefined : Save} onClick={save} disabled={saving || !changed.length}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {changed.length ? `Save ${changed.length} change${changed.length === 1 ? '' : 's'}` : 'Save'}
              </Button>
            }
          >
            <div className="px-5 pb-5">
              {SETTING_GROUPS.map((g) => (
                <section key={g.title} className="border-t border-line pt-4 first:border-0 first:pt-0">
                  <h3 className="text-sm font-semibold text-ink">{g.title}</h3>
                  <p className="text-xs text-ink-3">{g.hint}</p>
                  <div className="divide-y divide-line">
                    {g.fields.map((f) => (
                      <SettingRow
                        key={f.key}
                        f={f}
                        settings={settings}
                        value={form[f.key] ?? ''}
                        error={errs[f.key]}
                        onChange={(v) => {
                          setForm((p) => ({ ...p, [f.key]: v }));
                          if (errs[f.key]) setErrs((p) => ({ ...p, [f.key]: undefined }));
                        }}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
