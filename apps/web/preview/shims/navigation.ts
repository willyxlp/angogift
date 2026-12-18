import { useMemo } from 'react';
import { go, useLoc } from './router';

export function useRouter() {
  return {
    push: (href: string, opts?: { scroll?: boolean }) => {
      const y = window.scrollY;
      go(href);
      if (opts?.scroll === false) requestAnimationFrame(() => window.scrollTo(0, y));
    },
    replace: (href: string) => go(href, true),
    back: () => history.back(),
    refresh: () => window.dispatchEvent(new Event('ag-route')),
    prefetch: () => {},
  };
}
export const usePathname = () => useLoc().path;
export function useSearchParams() {
  const { search } = useLoc();
  return useMemo(() => new URLSearchParams(search), [search]);
}
export const useParams = <T extends Record<string, string>>() => useLoc().params as T;
