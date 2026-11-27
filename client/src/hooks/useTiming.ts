import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Returns a debounced copy of `value` after `delayMs` of inactivity.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Wraps a callback with a minimum cooldown interval (`cooldownMs`), returning [fn, isCoolingDown].
 */
export function useThrottledCallback<Args extends unknown[]>(
  fn: (...args: Args) => void,
  cooldownMs = 1500,
): [(...args: Args) => boolean, boolean] {
  const lastRunRef = useRef<number>(0);
  const [coolingDown, setCoolingDown] = useState(false);

  const throttled = useCallback(
    (...args: Args) => {
      const now = Date.now();
      if (now - lastRunRef.current < cooldownMs) {
        return false;
      }
      lastRunRef.current = now;
      setCoolingDown(true);
      setTimeout(() => setCoolingDown(false), cooldownMs);
      fn(...args);
      return true;
    },
    [fn, cooldownMs],
  );

  return [throttled, coolingDown];
}

/**
 * Observes a container element's width smoothly using ResizeObserver for fluid responsive SVG charts.
 */
export function useElementWidth<T extends HTMLElement>(fallbackWidth = 680): [
  React.RefObject<T | null>,
  number,
] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState<number>(fallbackWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) setWidth(w);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

