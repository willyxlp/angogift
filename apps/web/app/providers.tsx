'use client';
import { ReactNode } from 'react';
import { AreaProvider } from '@/lib/area';
import { CartProvider } from '@/lib/cart';
import { I18nProvider } from '@/lib/i18n';
import { SessionProvider } from '@/lib/session';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <SessionProvider>
        <AreaProvider>
          <CartProvider>{children}</CartProvider>
        </AreaProvider>
      </SessionProvider>
    </I18nProvider>
  );
}
