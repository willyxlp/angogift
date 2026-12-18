'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

/** The delivery area chosen in the header; drives "stores near you" and checkout defaults. */
const Ctx = createContext<{ municipality: string; setMunicipality: (m: string) => void }>({ municipality: 'Talatona', setMunicipality: () => {} });

export function AreaProvider({ children }: { children: ReactNode }) {
  const [municipality, set] = useState('Talatona');
  useEffect(() => { const m = localStorage.getItem('ag_area'); if (m) set(m); }, []);
  return <Ctx.Provider value={{ municipality, setMunicipality: (m) => { set(m); localStorage.setItem('ag_area', m); } }}>{children}</Ctx.Provider>;
}
export const useArea = () => useContext(Ctx);

export function rememberViewed(id: string) {
  const list: string[] = JSON.parse(localStorage.getItem('ag_recent') ?? '[]');
  localStorage.setItem('ag_recent', JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 10)));
}
export const recentlyViewed = (): string[] => {
  try { return JSON.parse(localStorage.getItem('ag_recent') ?? '[]'); } catch { return []; }
};
