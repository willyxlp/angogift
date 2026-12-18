'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

/**
 * Preview only: a tiny hash router standing in for the Next.js router, so the
 * real pages run as one static page (#/produto/123?x=1).
 */
export type Loc = { path: string; search: string; params: Record<string, string> };

const read = () => {
  const h = decodeURI(location.hash.replace(/^#/, '')) || '/';
  const [path, search = ''] = (h.startsWith('/') ? h : '/').split('?');
  return { path, search };
};

export const RouterCtx = createContext<Loc>({ path: '/', search: '', params: {} });

export function useLocationState() {
  const [loc, setLoc] = useState(read);
  useEffect(() => {
    const on = () => {
      const next = read();
      setLoc((prev) => {
        if (prev.path !== next.path) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener('hashchange', on);
    window.addEventListener('ag-route', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('ag-route', on); };
  }, []);
  return loc;
}

export function go(href: string, replace = false) {
  const h = '#' + href;
  if (replace) { history.replaceState(null, '', h); window.dispatchEvent(new Event('ag-route')); }
  else if (location.hash !== h) location.hash = h;
}

export const useLoc = () => useContext(RouterCtx);
export const Provider = ({ value, children }: { value: Loc; children: ReactNode }) => <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
