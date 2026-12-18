'use client';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

export function getToken() {
  return typeof window === 'undefined' ? null : localStorage.getItem('ag_token');
}
export function setToken(t: string | null) {
  if (t) localStorage.setItem('ag_token', t);
  else localStorage.removeItem('ag_token');
  window.dispatchEvent(new Event('ag-auth'));
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Init = { method?: string; body?: unknown; headers?: Record<string, string> };

export async function api<T = any>(path: string, init: Init = {}): Promise<T> {
  const token = getToken();
  const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        ...(!isForm && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...init.headers,
      },
      body: init.body ? (isForm ? (init.body as FormData) : JSON.stringify(init.body)) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Sem ligação ao servidor. Verifique a internet e tente novamente.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) setToken(null);
    const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new ApiError(res.status, msg ?? 'Erro de ligação. Tente novamente.');
  }
  return data as T;
}

/** Sends one image to Supabase Storage through the API; returns its public URL. */
export async function uploadStoreImage(storeId: string, file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { url } = await api<{ url: string }>(`/uploads/stores/${storeId}/images`, { body: form });
  return url;
}
