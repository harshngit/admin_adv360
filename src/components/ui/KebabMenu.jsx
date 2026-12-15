import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { cn } from '../../utils/helpers';

const MENU_WIDTH = 200;

/**
 * Three-dot (kebab) row menu.
 * Rendered in a portal with fixed positioning so it never gets clipped by
 * the table's overflow, and flips upward when there is no room below.
 *
 * items: [{ label, icon: LucideIcon, onClick, tone: 'danger' | 'success', disabled }]
 *        use { divider: true } for a separator.
 */
export default function KebabMenu({ items = [], label = 'Row actions' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, up: false });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const menuH = menuRef.current?.offsetHeight || items.length * 38 + 12;
    const up = r.bottom + menuH + 8 > window.innerHeight && r.top > menuH;
    const left = Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    setPos({ top: up ? r.top - menuH - 4 : r.bottom + 4, left, up });
  };

  useLayoutEffect(() => {
    if (open) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onScroll = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition',
          'hover:bg-surface-sunk hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40',
          open && 'bg-surface-sunk text-ink',
        )}
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
            className="fixed z-[60] animate-pop-in rounded-xl border border-line-strong bg-surface p-1.5 shadow-pop"
          >
            {items.map((item, i) =>
              item.divider ? (
                <div key={`d-${i}`} className="my-1 h-px bg-surface-sunk" />
              ) : (
                <button
                  key={item.label}
                  role="menuitem"
                  type="button"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    item.onClick?.();
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40',
                    item.tone === 'danger'
                      ? 'text-oxblood hover:bg-oxblood-soft'
                      : item.tone === 'success'
                        ? 'text-green hover:bg-green-soft'
                        : 'text-ink-2 hover:bg-surface-sunk',
                  )}
                >
                  {item.icon && <item.icon className="h-4 w-4 shrink-0 opacity-80" />}
                  <span className="truncate">{item.label}</span>
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
