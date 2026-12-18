'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

export type Me = {
  id: string; name: string; phone: string; email: string | null; role: 'CUSTOMER' | 'COURIER' | 'ADMIN'; locale: string;
  memberships: { role: string; store: { id: string; name: string; slug: string; status: string } }[];
  courierProfile?: { vehicle: string; plate: string | null; isVerified: boolean; isOnline: boolean } | null;
};

const Ctx = createContext<{ user: Me | null; ready: boolean; refresh: () => Promise<void>; signIn: (token: string, user: Me) => void; signOut: () => void }>(null as never);

/** The signed-in user (any role), shared by the shop, store portal and admin. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setReady(true); return; }
    try { setUser(await api<Me>('/auth/me')); } catch { setUser(null); }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const onAuth = () => { if (!getToken()) setUser(null); };
    window.addEventListener('ag-auth', onAuth);
    return () => window.removeEventListener('ag-auth', onAuth);
  }, [refresh]);

  return (
    <Ctx.Provider value={{
      user, ready, refresh,
      signIn: (token, u) => { setToken(token); setUser(u); },
      signOut: () => { setToken(null); setUser(null); },
    }}>
      {children}
    </Ctx.Provider>
  );
}
export const useSession = () => useContext(Ctx);

/** Where a user lands after logging in when no page asked for them. */
export function homeFor(u: Me) {
  if (u.role === 'ADMIN') return '/admin';
  if (u.role === 'COURIER') return '/estafeta';
  if (u.memberships.length) return '/merchant';
  return '/';
}

/** Only follow same-site paths after login. */
export const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') && n !== '/login' ? n : null);
