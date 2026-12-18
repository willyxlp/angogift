import { ReactNode } from 'react';
import { Footer, Header } from '@/components/shop/Header';

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shop">
      <Header />
      <main className="shop-main">{children}</main>
      <Footer />
    </div>
  );
}
