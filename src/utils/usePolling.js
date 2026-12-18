import { useEffect, useRef } from 'react';

/**
 * Calls fn now and then every `ms` while the tab is visible (paused in background tabs,
 * refreshed as soon as the tab comes back). Pass enabled=false to stop.
 */
export function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;

  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => {
      if (!document.hidden) saved.current();
    };
    tick();
    const t = setInterval(tick, ms);
    const onVisible = () => !document.hidden && saved.current();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms, enabled]);
}
