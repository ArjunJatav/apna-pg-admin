'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api/errors';

export interface Resource<T> {
  data: T | null;
  error: string | null;
  /** Fetches again, keeping the old data on screen meanwhile. */
  reload: () => Promise<void>;
}

/** Loads data when the page opens and again when `load` changes. Memoise `load`. */
export function useResource<T>(load: () => Promise<T>): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const result = await load();
      // A slow, older answer must not replace a newer one.
      if (call !== latest.current) return;
      setData(result);
      setError(null);
    } catch (failure) {
      if (call === latest.current) setError(errorMessage(failure));
    }
  }, [load]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return { data, error, reload };
}
