import { useEffect, useRef, useState } from 'react';
import { Briefcase, ChevronDown, Loader2, Search, X } from 'lucide-react';
import Badge from './ui/Badge';
import { inputClass, errorClass } from './ui/FormField';
import { adminApi } from '../services/adminApi';
import { normalizeUser, toList } from '../services/normalize';
import { compact, useDebounced } from '../utils/hooks';
import { cn } from '../utils/helpers';

const PAGE = 20;

/**
 * Dropdown for picking one advocate (GET /users?role=advocate). Opening it lists advocates straight away;
 * typing narrows the list by name, email, phone or enrolment number.
 * value / onChange: { id, name, enrolmentNo } | null, the same shape as a coupon's `assignedTo`.
 */
export default function AdvocatePicker({ value, onChange, invalid, placeholder = 'Choose an advocate, or type to search', className }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0); // keyboard highlight
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const term = useDebounced(q.trim(), 300);
  const query = compact({ role: 'advocate', q: term.slice(0, 100), limit: PAGE });

  // Load the first page whenever the list is open and the search changes.
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoading(true);
    setFailed(false);
    adminApi
      .listUsers(query)
      .then((res) => {
        if (!alive) return;
        const { items, nextCursor } = toList(res);
        setResults(items.map(normalizeUser).filter((u) => u.status !== 'deleted'));
        setCursor(nextCursor);
        setActive(0);
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, term]);

  const loadMore = async () => {
    setMore(true);
    try {
      const { items, nextCursor } = toList(await adminApi.listUsers({ ...query, cursor }));
      setResults((prev) => [...prev, ...items.map(normalizeUser).filter((u) => u.status !== 'deleted')]);
      setCursor(nextCursor);
    } catch {
      setFailed(true);
    } finally {
      setMore(false);
    }
  };

  // Close the list when clicking elsewhere.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Keep the highlighted row in view.
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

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
      e.preventDefault(); // don't submit the form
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
        aria-label="Choose an advocate"
        className={cn(inputClass, 'cursor-pointer pr-9 pl-9', invalid && errorClass)}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className={cn('h-4 w-4 transition', open && 'rotate-180')} />}
      </span>

      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-pop">
          <p className="border-b border-line px-3 py-2 text-xs text-ink-3">
            {term ? `Advocates matching “${term}”` : 'All advocates. Type a name, email, phone or enrolment number to narrow the list.'}
          </p>
          <div ref={listRef} role="listbox" className="scroll-thin max-h-72 overflow-y-auto p-1">
            {failed && <p className="px-3 py-2 text-sm text-oxblood">Could not load advocates. Close and try again.</p>}
            {!failed && loading && !results.length && <p className="px-3 py-2 text-sm text-ink-3">Loading advocates…</p>}
            {!failed && !loading && !results.length && (
              <p className="px-3 py-2 text-sm text-ink-3">{term ? `No advocate matches “${term}”.` : 'No advocates yet.'}</p>
            )}
            {results.map((u, i) => {
              const verified = u.advocateStatus === 'verified';
              return (
                <button
                  key={u.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  data-i={i}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(u)}
                  className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition', i === active && 'bg-surface-sunk')}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brass-soft text-brass">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{u.name}</span>
                    <span className="block truncate text-xs text-ink-3">
                      {[u.advocate?.enrolmentNo && `Enrolment no. ${u.advocate.enrolmentNo}`, u.email].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {u.status === 'suspended' ? (
                    <Badge tone="red" dot={false}>Suspended</Badge>
                  ) : (
                    !verified && <Badge tone="amber" dot={false}>Not verified</Badge>
                  )}
                </button>
              );
            })}
            {cursor && !loading && (
              <button
                type="button"
                onClick={loadMore}
                disabled={more}
                className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-navy transition hover:bg-surface-sunk disabled:opacity-60"
              >
                {more && <Loader2 className="h-4 w-4 animate-spin" />}
                Show more advocates
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
