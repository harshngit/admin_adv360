import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Landmark, Loader2, Search, X } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { ErrorState } from './ui/Panel';
import { errorClass, inputClass } from './ui/FormField';
import { adminApi } from '../services/adminApi';
import { toList } from '../services/normalize';
import { courtDataErrorMessage } from '../config/courtData';
import { useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

const place = (c) => [c?.district, c?.state].filter(Boolean).join(', ');

/**
 * Dropdown for picking one of our courts (GET /courts?q=…, active courts only).
 * Opening it lists courts straight away; typing narrows the list.
 * value / onChange: { id, name, district?, state? } | null.
 */
export function CourtPicker({ value, onChange, invalid, placeholder = 'Choose a court, or type to search', className, clearable = true }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const term = useDebounced(q.trim(), 300);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoading(true);
    setFailed(false);
    adminApi
      .listCourts({ q: term.slice(0, 100) || undefined, active: 'true', limit: 25 })
      .then((res) => {
        if (!alive) return;
        setResults(toList(res).items);
        setActive(0);
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, term]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  if (value) {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border border-line-strong bg-surface px-3 py-2', className)}>
        <Landmark className="h-4 w-4 shrink-0 text-navy" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{value.name}</span>
          {place(value) && <span className="block truncate text-xs text-ink-3">{place(value)}</span>}
        </span>
        {clearable && (
          <button type="button" onClick={() => onChange(null)} aria-label="Clear court" title="Clear" className="rounded-md p-1.5 text-ink-3 transition hover:bg-surface-sunk hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  const pick = (c) => {
    onChange({ id: c.id, name: c.name, district: c.district ?? null, state: c.state ?? null });
    setQ('');
    setOpen(false);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault();
      pick(results[active]);
    }
  };

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-label="Choose a court"
        className={cn(inputClass, 'cursor-pointer pr-9 pl-9', invalid && errorClass)}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className={cn('h-4 w-4 transition', open && 'rotate-180')} />}
      </span>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-pop">
          <div role="listbox" className="scroll-thin max-h-64 overflow-y-auto p-1">
            {failed && <p className="px-3 py-2 text-sm text-oxblood">Could not load courts. Close and try again.</p>}
            {!failed && loading && !results.length && <p className="px-3 py-2 text-sm text-ink-3">Loading courts…</p>}
            {!failed && !loading && !results.length && (
              <p className="px-3 py-2 text-sm text-ink-3">{term ? `No court matches “${term}”. Add it on the Courts page first.` : 'No courts yet.'}</p>
            )}
            {results.map((c, i) => (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(c)}
                className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition', i === active && 'bg-surface-sunk')}
              >
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{c.name}</span>
                  {place(c) && <span className="block truncate text-xs text-ink-3">{place(c)}</span>}
                </span>
              </button>
            ))}
          </div>
          {results.length >= 25 && <p className="border-t border-line px-3 py-1.5 text-xs text-ink-3">Showing the first 25. Type to find others.</p>}
        </div>
      )}
    </div>
  );
}

/**
 * "Link to a court" pop-up. onSave(courtId | null) returns a promise; the pop-up closes on success.
 * allowUnlink adds "Remove the link" (sends null).
 */
export function LinkCourtDialog({ title, subtitle, children, current, allowUnlink = false, note, onSave, onClose }) {
  const [court, setCourt] = useState(current ?? null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const save = async (courtId, which) => {
    setBusy(which);
    setError(null);
    try {
      await onSave(courtId);
      onClose();
    } catch (e) {
      setError({ ...e, message: courtDataErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          {allowUnlink && current && (
            <Button variant="ghost" className="mr-auto text-oxblood hover:bg-oxblood-soft hover:text-oxblood" disabled={Boolean(busy)} onClick={() => save(null, 'unlink')}>
              {busy === 'unlink' && <Loader2 className="h-4 w-4 animate-spin" />}
              Remove the link
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!court || court.id === current?.id || Boolean(busy)} onClick={() => save(court.id, 'save')}>
            {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}
            Save link
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ErrorState error={error} />
        {children}
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink-2">Our court</p>
          <CourtPicker value={court} onChange={setCourt} />
        </div>
        {note && <p className="rounded-xl bg-surface-sunk px-3.5 py-3 text-xs text-ink-3">{note}</p>}
      </div>
    </Modal>
  );
}
