'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type CartLine = {
  productId: string; variantId: string; name: string; variantName?: string; image?: string;
  unitPrice: number; quantity: number; personalization?: string;
};
export type Cart = { storeId: string; storeName: string; storeSlug?: string; lines: CartLine[] } | null;
type StoreRef = { id: string; name: string; slug?: string };

const KEY = 'ag_cart';

/** Phase 1 checkout is single-store (concept §12), so the cart holds one store at a time. Same rules as the mobile app. */
const CartContext = createContext<{
  cart: Cart; count: number; subtotal: number;
  add: (store: StoreRef, line: CartLine) => 'added' | 'other-store';
  replaceWith: (store: StoreRef, line: CartLine) => void;
  setQty: (variantId: string, personalization: string | undefined, q: number) => void;
  clear: () => void;
}>(null as never);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(null);
  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { /* corrupt cart: start empty */ }
    // Keep several open tabs in sync.
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setCart(e.newValue ? JSON.parse(e.newValue) : null); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const save = (c: Cart) => { setCart(c); if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); };
  const make = (s: StoreRef, lines: CartLine[]): Cart => ({ storeId: s.id, storeName: s.name, storeSlug: s.slug, lines });

  const add = (store: StoreRef, line: CartLine) => {
    if (cart && cart.storeId !== store.id && cart.lines.length) return 'other-store' as const;
    const lines = cart?.storeId === store.id ? [...cart.lines] : [];
    const same = lines.findIndex((l) => l.variantId === line.variantId && l.personalization === line.personalization);
    if (same >= 0) lines[same] = { ...lines[same], quantity: Math.min(20, lines[same].quantity + line.quantity) };
    else lines.push(line);
    save(make(store, lines));
    return 'added' as const;
  };

  return (
    <CartContext.Provider value={{
      cart,
      count: cart?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0,
      subtotal: cart?.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) ?? 0,
      add,
      replaceWith: (store, line) => save(make(store, [line])),
      setQty: (variantId, personalization, q) => {
        if (!cart) return;
        const lines = cart.lines
          .map((l) => (l.variantId === variantId && l.personalization === personalization ? { ...l, quantity: Math.min(20, q) } : l))
          .filter((l) => l.quantity > 0);
        save(lines.length ? { ...cart, lines } : null);
      },
      clear: () => save(null),
    }}>
      {children}
    </CartContext.Provider>
  );
}
export const useCart = () => useContext(CartContext);
