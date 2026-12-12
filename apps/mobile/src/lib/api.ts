import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

let token: string | null = null;
export const setApiToken = (t: string | null) => { token = t; };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/**
 * Small fetch wrapper with a timeout and one retry for GETs, since mobile data
 * in Luanda can drop. Writes are never retried blindly: checkout sends an
 * Idempotency-Key so a manual retry is safe.
 */
export async function api<T = any>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const method = init.method ?? (init.body ? 'POST' : 'GET');
  const attempt = async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      return await fetch(`${API_URL}${path}`, {
        method,
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...init.headers },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
    } finally {
      clearTimeout(timer);
    }
  };
  let res: Response;
  try {
    res = await attempt();
  } catch {
    if (method !== 'GET') throw new ApiError(0, 'Sem ligação. Verifique a internet e tente novamente.');
    try { res = await attempt(); } catch { throw new ApiError(0, 'Sem ligação. Verifique a internet e tente novamente.'); }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data.message) ? data.message.join('\n') : data.message;
    throw new ApiError(res.status, msg ?? 'Erro inesperado');
  }
  return data as T;
}

export const storage = {
  get: async <T,>(k: string): Promise<T | null> => {
    const v = await AsyncStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  },
  set: (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)),
  del: (k: string) => AsyncStorage.removeItem(k),
};
