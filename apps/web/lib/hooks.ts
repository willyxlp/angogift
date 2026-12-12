'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Fetch with loading/error state. Polls when `pollMs` is set (new orders, etc). */
export function useApi<T = any>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setLoading(!!path);
    reload();
    if (!pollMs) return;
    const t = setInterval(reload, pollMs);
    return () => clearInterval(t);
  }, [reload, pollMs, path]);

  return { data, error, loading, reload, setData };
}

export function useMe() {
  return useApi<{
    id: string; name: string; role: 'CUSTOMER' | 'COURIER' | 'ADMIN';
    memberships: { role: string; store: { id: string; name: string; slug: string; status: string } }[];
  }>('/auth/me');
}
