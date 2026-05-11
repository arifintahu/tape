'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useState-shaped hook that mirrors its value into localStorage.
 *
 * Why a custom hook: SSR + Next.js means localStorage doesn't exist at first
 * render, and a naive `localStorage.getItem` on init causes hydration
 * mismatches. We initialise with the SSR-safe default, then hydrate from
 * localStorage on the client after mount.
 *
 * The key is namespaced under "tape:" so a deploy on tape.fi doesn't
 * collide with anything else in the user's browser.
 */
export function usePersistentState<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void] {
  const fullKey = `tape:${key}`;
  const [value, setValue] = useState<T>(initial);
  const hydrated = useRef(false);

  // Load on mount.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(fullKey);
      if (raw !== null) {
        setValue(JSON.parse(raw) as T);
      }
    } catch {
      // ignore — corrupt JSON or quota issues just fall back to default
    }
    hydrated.current = true;
  }, [fullKey]);

  // Persist on change. Skip the very first effect run (which holds the
  // default) so we don't clobber an existing stored value with the default.
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(value));
    } catch {
      // quota / Safari private mode — silently degrade
    }
  }, [fullKey, value]);

  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => (typeof next === 'function' ? (next as (p: T) => T)(prev) : next));
  }, []);

  return [value, set];
}
