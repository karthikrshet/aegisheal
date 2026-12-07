import { useCallback, useEffect, useRef } from 'react';

/**
 * Wrap a reload function so bursts of live events trigger at most one
 * silent reload per `wait` ms (keeps the UI fresh without hammering the API).
 *
 * The trailing reload opens a new window of its own, so an event right after it waits instead
 * of reloading again at once, and it calls the latest `reload` passed in (pages may pass an
 * inline function that changes on every render).
 */
export function useThrottledReload(reload, wait = 1500) {
  const timer = useRef(null);
  const pending = useRef(false);
  const latest = useRef(reload);
  latest.current = reload;

  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback(() => {
    latest.current({ silent: true });
    timer.current = setTimeout(() => {
      timer.current = null;
      if (pending.current) {
        pending.current = false;
        run();
      }
    }, wait);
  }, [wait]);

  return useCallback(() => {
    if (timer.current) {
      pending.current = true;
      return;
    }
    run();
  }, [run]);
}
