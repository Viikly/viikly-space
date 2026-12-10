import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/api';

/**
 * Fetches a public JSON endpoint once. Any failure (network, 4xx/5xx, bad JSON) yields `null`
 * so callers can simply hide the feature: the page never breaks because a backend is off.
 */
export function usePublicJson<T>(path: string | null): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    fetch(apiUrl(path), { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<T>) : null))
      .then((payload) => {
        if (!controller.signal.aborted) setData(payload);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [path]);

  return data;
}
