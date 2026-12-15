import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '../../utils/helpers';

const toOption = (o) => (typeof o === 'object' ? { value: String(o.value), label: o.label ?? String(o.value) } : { value: String(o), label: String(o) });
const MAX_LIST = 288; // px, matches max-h-72

/**
 * Custom dropdown that replaces <select> everywhere (div-based, styled like the rest of the console).
 *
 * value / onChange(value)   controlled; values are strings
 * options                   strings or { value, label }
 * emptyLabel                adds a first option with value '' (e.g. "Any status"); also the placeholder
 * placeholder               shown when nothing is selected and there is no emptyLabel
 * searchable                filter box; on automatically for lists longer than 8
 * size                      'md' (default, like inputs) | 'sm' (compact, e.g. pagination)
 *
 * Keyboard: Enter/Space/↓ opens, ↑↓ Home End move, Enter selects, Esc closes, typing jumps to a match.
 * The list renders in a portal with fixed positioning so tables and dialogs never clip it.
 */
export default function Select({
  value,
  onChange,
  options = [],
  emptyLabel,
  placeholder = 'Select…',
  searchable,
  size = 'md',
  id,
  invalid = false,
  disabled = false,
  className,
  'aria-label': ariaLabel,
}) {
  const autoId = useId();
  const listId = `${id || autoId}-list`;
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const typeahead = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);

  const all = useMemo(() => {
    const list = options.map(toOption);
    return emptyLabel !== undefined ? [{ value: '', label: emptyLabel }, ...list] : list;
  }, [options, emptyLabel]);
  const canSearch = searchable ?? all.length > 8;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((o) => o.label.toLowerCase().includes(q)) : all;
  }, [all, query]);

  const current = String(value ?? '');
  const selected = all.find((o) => o.value === current);
  const showPlaceholder = !selected || (selected.value === '' && emptyLabel === undefined);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const up = below < Math.min(MAX_LIST, 220) + 16 && r.top > below;
    const width = Math.max(r.width, 176);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    setPos(up ? { left, width, bottom: window.innerHeight - r.top + 4 } : { left, width, top: r.bottom + 4 });
  };

  const openList = () => {
    if (disabled) return;
    setQuery('');
    setActive(Math.max(0, all.findIndex((o) => o.value === current)));
    place();
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  };
  const choose = (opt) => {
    if (opt.value !== current) onChange?.(opt.value);
    close();
  };

  // Keep the list attached to the button while the page or a dialog scrolls; close on outside clicks.
  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    const onDown = (e) => {
      if (!btnRef.current?.contains(e.target) && !listRef.current?.contains(e.target)) close(false);
    };
    const onMove = (e) => {
      if (!listRef.current?.contains(e.target)) place();
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && canSearch) searchRef.current?.focus();
  }, [open, canSearch]);

  // Keep the highlighted option in view.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  const onKeyDown = (e) => {
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const last = shown.length - 1;
    const keys = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => shown[active] && choose(shown[active]),
      Escape: () => close(),
      Tab: () => close(false),
    };
    if (keys[e.key]) {
      if (e.key !== 'Tab') e.preventDefault();
      e.stopPropagation(); // Escape must close the list, not the dialog around it
      keys[e.key]();
      return;
    }
    // Type-to-jump when there is no search box.
    if (!canSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const t = typeahead.current;
      t.text = Date.now() - t.at > 600 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
      t.at = Date.now();
      const i = shown.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (i !== -1) setActive(i);
    }
  };

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        data-value={current}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-lg border bg-surface text-left text-ink transition',
          'focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
          size === 'sm' ? 'h-8 px-2.5 text-sm' : 'min-h-[38px] px-3 py-2 text-sm',
          invalid
            ? 'border-oxblood/60 focus-visible:border-oxblood focus-visible:ring-oxblood/15'
            : open
              ? 'border-navy ring-2 ring-navy/15'
              : 'border-line-strong hover:border-ink-4 focus-visible:border-navy focus-visible:ring-navy/15',
          className,
        )}
      >
        <span className={cn('truncate', showPlaceholder && 'text-ink-4', selected?.value === '' && emptyLabel !== undefined && 'text-ink-2')}>
          {showPlaceholder ? placeholder : selected.label}
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={listRef}
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
            className="fixed z-[80] animate-pop-in overflow-hidden rounded-xl border border-line bg-surface shadow-pop"
            onKeyDown={onKeyDown}
          >
            {canSearch && (
              <div className="relative border-b border-line p-1.5">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder="Search…"
                  aria-label="Search options"
                  aria-controls={listId}
                  className="h-8 w-full rounded-md bg-surface-sunk pr-2 pl-8 text-sm text-ink placeholder:text-ink-4 focus:outline-none"
                />
              </div>
            )}
            <ul id={listId} role="listbox" className="scroll-thin max-h-72 overflow-y-auto p-1">
              {shown.length === 0 && <li className="px-3 py-2.5 text-sm text-ink-3">No matches</li>}
              {shown.map((o, i) => {
                const isSel = o.value === current;
                return (
                  <li
                    key={o.value || '__empty'}
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={isSel}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()} // keep focus where it is until we choose
                    onClick={() => choose(o)}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm',
                      i === active ? 'bg-surface-sunk text-ink' : 'text-ink-2',
                      isSel && 'font-medium text-navy',
                      o.value === '' && !isSel && 'text-ink-3',
                    )}
                  >
                    <span className="truncate">{o.label}</span>
                    {isSel && <Check className="h-4 w-4 shrink-0 text-navy" />}
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
