import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api, setApiToken, storage } from './api';

export type User = { id: string; name: string; phone: string; role: string; locale: string };

const AuthContext = createContext<{
  user: User | null;
  ready: boolean;
  login: (phone: string, password: string) => Promise<void>;
  register: (d: { name: string; phone: string; password: string }) => Promise<void>;
  logout: () => void;
}>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const t = await storage.get<string>('ag_token');
      if (t) {
        setApiToken(t);
        try { setUser(await api('/auth/me')); } catch { setApiToken(null); await storage.del('ag_token'); }
      }
      setReady(true);
    })();
  }, []);

  async function finish(res: { token: string; user: User }) {
    setApiToken(res.token);
    await storage.set('ag_token', res.token);
    setUser(res.user);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        login: async (phone, password) => finish(await api('/auth/login', { body: { phone, password } })),
        register: async (d) => finish(await api('/auth/register', { body: d })),
        logout: () => { setApiToken(null); storage.del('ag_token'); setUser(null); },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
