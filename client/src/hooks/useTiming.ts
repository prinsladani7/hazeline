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

