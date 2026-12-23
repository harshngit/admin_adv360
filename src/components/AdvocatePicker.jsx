import { useEffect, useRef, useState } from 'react';
import { Briefcase, Loader2, Search, X } from 'lucide-react';
import { inputClass, errorClass } from './ui/FormField';
import { adminApi } from '../services/adminApi';
import { normalizeUser, toList } from '../services/normalize';
import { useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

/**
 * Search box for one advocate (GET /users?role=advocate&q=…).
 * value / onChange: { id, name, enrolmentNo } | null, the same shape as a coupon's `assignedTo`.
 */
export default function AdvocatePicker({ value, onChange, invalid, placeholder = 'Search by name, email, phone or enrolment no.', className }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef(null);
  const term = useDebounced(q.trim(), 300);

  useEffect(() => {
    if (!term) {
      setResults([]);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setFailed(false);
    adminApi
      .listUsers({ role: 'advocate', q: term.slice(0, 100), limit: 8 })
      .then((res) => alive && setResults(toList(res).items.map(normalizeUser)))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [term]);

  // Close the list when clicking elsewhere.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  if (value) {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border border-line-strong bg-surface px-3 py-2', className)}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brass-soft text-brass">
          <Briefcase className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{value.name || 'Unnamed advocate'}</span>
          {value.enrolmentNo && <span className="block truncate text-xs text-ink-3">Enrolment no. {value.enrolmentNo}</span>}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Remove advocate"
          title="Remove"
          className="rounded-md p-1.5 text-ink-3 transition hover:bg-surface-sunk hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const pick = (u) => {
    onChange({ id: u.id, name: u.fullName || u.name, enrolmentNo: u.advocate?.enrolmentNo ?? null });
    setQ('');
    setOpen(false);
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
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        placeholder={placeholder}
        aria-label="Find an advocate"
        className={cn(inputClass, 'pl-9', invalid && errorClass)}
      />
      {loading && <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-ink-3" />}
      {open && term && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line-strong bg-surface p-1 shadow-pop">
          {failed && <p className="px-3 py-2 text-sm text-oxblood">Could not search advocates. Try again.</p>}
          {!failed && !loading && !results.length && <p className="px-3 py-2 text-sm text-ink-3">No advocate matches “{term}”.</p>}
          {results.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => pick(u)}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-surface-sunk"
            >
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{u.name}</span>
                <span className="block truncate text-xs text-ink-3">
                  {[u.advocate?.enrolmentNo && `Enrolment no. ${u.advocate.enrolmentNo}`, u.email].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
