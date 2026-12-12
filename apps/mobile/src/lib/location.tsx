import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { storage } from './api';

/** The delivery area chosen in the home header; drives "nearby stores" and checkout defaults. */
const Ctx = createContext<{ municipality: string; setMunicipality: (m: string) => void }>({ municipality: 'Talatona', setMunicipality: () => {} });

export function LocationProvider({ children }: { children: ReactNode }) {
  const [municipality, set] = useState('Talatona');
  useEffect(() => { storage.get<string>('ag_area').then((m) => m && set(m)); }, []);
  return <Ctx.Provider value={{ municipality, setMunicipality: (m) => { set(m); storage.set('ag_area', m); } }}>{children}</Ctx.Provider>;
}
export const useLocation = () => useContext(Ctx);

export async function rememberViewed(id: string) {
  const list = (await storage.get<string[]>('ag_recent')) ?? [];
  await storage.set('ag_recent', [id, ...list.filter((x) => x !== id)].slice(0, 10));
}
export const recentlyViewed = () => storage.get<string[]>('ag_recent');
