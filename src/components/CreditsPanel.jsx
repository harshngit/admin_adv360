import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Coins, Loader2, Minus, Plus } from 'lucide-react';
import Panel, { ErrorState } from './ui/Panel';
import Button from './ui/Button';
import Modal from './ui/Modal';
import FormField from './ui/FormField';
import { adjustCredits, fetchCredits } from '../store/slices/advocatesSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { cn, formatDateTime } from '../utils/helpers';

const KIND = {
  starting: 'Starting credits', purchase: 'Bought', accept: 'Accepted a request', refund: 'Refund',
  admin_adjust: 'Admin adjustment', purchase_reversal: 'Purchase reversed',
};

function AdjustDialog({ advocateId, balance, onClose }) {
  const dispatch = useDispatch();
  const [mode, setMode] = useState('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const n = Number(amount);
  const delta = mode === 'add' ? n : -n;

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!Number.isInteger(n) || n < 1 || n > 500) local.amount = 'A whole number from 1 to 500.';
    else if (mode === 'remove' && n > balance) local.amount = `They only have ${balance}.`;
    if (!reason.trim()) local.reason = 'Say why. This is kept in the audit log.';
    else if (reason.trim().length > 2000) local.reason = 'At most 2000 characters.';
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setError(null);
    try {
      const res = await dispatch(adjustCredits({ id: advocateId, delta, reason: reason.trim() })).unwrap();
      dispatch(addToast({ message: `${delta > 0 ? 'Added' : 'Took away'} ${n} credit${n === 1 ? '' : 's'}. New balance: ${res.balance}.` }));
      onClose();
    } catch (err) {
      setErrs(fieldErrors(err));
      setError(err.code === 'CREDITS_INSUFFICIENT' ? { message: 'That would take the balance below zero.' } : err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Adjust credits"
      subtitle={`Current balance: ${balance}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="credits-form" variant={mode === 'remove' ? 'danger' : 'primary'} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'add' ? 'Add credits' : 'Take away credits'}
          </Button>
        </>
      }
    >
      <form id="credits-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={error} />
        <div className="grid grid-cols-2 gap-2">
          {[['add', 'Add', Plus], ['remove', 'Take away', Minus]].map(([m, label, Icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition',
                mode === m ? (m === 'add' ? 'border-navy/40 bg-navy-soft text-navy' : 'border-oxblood/40 bg-oxblood-soft text-oxblood') : 'border-line-strong text-ink-2 hover:bg-surface-sunk',
              )}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
        <FormField
          field={{ key: 'amount', label: 'How many', type: 'number', required: true, placeholder: '10', hint: Number.isInteger(n) && n > 0 ? `New balance: ${balance + delta}` : '1 to 500 at a time' }}
          value={amount}
          error={errs.amount || errs.delta}
          onChange={(v) => setAmount(v === '' ? '' : String(v))}
        />
        <FormField
          field={{ key: 'reason', label: 'Reason', type: 'textarea', rows: 3, required: true, placeholder: 'Goodwill credit after the outage on 12 Dec.' }}
          value={reason}
          error={errs.reason}
          onChange={setReason}
        />
      </form>
    </Modal>
  );
}

/** Super only: an advocate's credit balance and history, with add / take away. */
export default function CreditsPanel({ advocateId }) {
  const dispatch = useDispatch();
  const c = useSelector((s) => s.advocates.credits[advocateId]);
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    dispatch(fetchCredits({ id: advocateId }));
  }, [dispatch, advocateId]);

  return (
    <Panel
      title="Credits"
      subtitle="Spent when accepting open requests"
      action={c?.balance != null && <Button variant="secondary" icon={Coins} onClick={() => setAdjusting(true)}>Adjust</Button>}
    >
      {c?.status === 'failed' && <ErrorState error={c.error} onRetry={() => dispatch(fetchCredits({ id: advocateId }))} className="mx-5 mb-4" />}
      {c?.balance != null && (
        <p className="px-5 pb-3">
          <span className="font-display text-3xl font-semibold text-ink">{c.balance}</span>
          <span className="ml-1.5 text-sm text-ink-3">credit{c.balance === 1 ? '' : 's'}</span>
        </p>
      )}
      <ul className="max-h-80 divide-y divide-line overflow-y-auto border-t border-line">
        {!c || (c.status === 'loading' && !c.items.length) ? (
          <li className="flex items-center gap-2 px-5 py-4 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</li>
        ) : !c.items.length ? (
          <li className="px-5 py-4 text-sm text-ink-3">No credit history yet.</li>
        ) : (
          c.items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-3 px-5 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="text-ink">{KIND[it.kind] || it.kind}</p>
                {it.note && <p className="truncate text-xs text-ink-3" title={it.note}>{it.note}</p>}
                <p className="text-[11px] text-ink-4">{formatDateTime(it.createdAt)}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn('font-medium', it.delta > 0 ? 'text-green' : 'text-oxblood')}>{it.delta > 0 ? `+${it.delta}` : it.delta}</p>
                <p className="text-[11px] text-ink-3">→ {it.balanceAfter}</p>
              </div>
            </li>
          ))
        )}
      </ul>
      {c?.nextCursor && (
        <div className="border-t border-line px-5 py-2.5">
          <button type="button" disabled={c.status === 'loading'} onClick={() => dispatch(fetchCredits({ id: advocateId, cursor: c.nextCursor }))} className="text-sm font-medium text-navy hover:underline">
            Load older entries
          </button>
        </div>
      )}
      {adjusting && <AdjustDialog advocateId={advocateId} balance={c?.balance ?? 0} onClose={() => setAdjusting(false)} />}
    </Panel>
  );
}
