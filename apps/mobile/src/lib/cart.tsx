import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { storage } from './api';

export type CartLine = {
  productId: string; variantId: string; name: string; variantName?: string; image?: string;
  unitPrice: number; quantity: number; personalization?: string;
};
export type Cart = { storeId: string; storeName: string; lines: CartLine[] } | null;

/** Phase 1 checkout is single-store (concept §12), so the cart holds one store at a time. */
const CartContext = createContext<{
  cart: Cart;
  count: number;
  subtotal: number;
  add: (store: { id: string; name: string }, line: CartLine) => 'added' | 'other-store';
  replaceWith: (store: { id: string; name: string }, line: CartLine) => void;
  setQty: (variantId: string, q: number) => void;
  clear: () => void;
}>(null as never);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(null);
  useEffect(() => { storage.get<Cart>('ag_cart').then(setCart); }, []);
  const save = (c: Cart) => { setCart(c); c ? storage.set('ag_cart', c) : storage.del('ag_cart'); };

  const add = (store: { id: string; name: string }, line: CartLine) => {
    if (cart && cart.storeId !== store.id && cart.lines.length) return 'other-store' as const;
    const lines = cart?.storeId === store.id ? [...cart.lines] : [];
    const same = lines.findIndex((l) => l.variantId === line.variantId && l.personalization === line.personalization);
    if (same >= 0) lines[same] = { ...lines[same], quantity: Math.min(20, lines[same].quantity + line.quantity) };
    else lines.push(line);
    save({ storeId: store.id, storeName: store.name, lines });
    return 'added' as const;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        count: cart?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0,
        subtotal: cart?.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) ?? 0,
        add,
        replaceWith: (store, line) => save({ storeId: store.id, storeName: store.name, lines: [line] }),
        setQty: (variantId, q) => {
          if (!cart) return;
          const lines = cart.lines.map((l) => (l.variantId === variantId ? { ...l, quantity: q } : l)).filter((l) => l.quantity > 0);
          save(lines.length ? { ...cart, lines } : null);
        },
        clear: () => save(null),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
