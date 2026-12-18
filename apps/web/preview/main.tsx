import { ComponentType, ReactNode, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider, useLocationState } from './shims/router';
import { Providers } from '../app/providers';
import { PreviewBar } from './bar';

import ShopLayout from '../app/(shop)/layout';
import Home from '../app/(shop)/page';
import Search from '../app/(shop)/pesquisa/page';
import Product from '../app/(shop)/produto/[id]/page';
import Store from '../app/(shop)/loja/[slug]/page';
import Stores from '../app/(shop)/lojas/page';
import Cart from '../app/(shop)/carrinho/page';
import Checkout from '../app/(shop)/checkout/page';
import Orders from '../app/(shop)/encomendas/page';
import Order from '../app/(shop)/encomendas/[id]/page';
import Account from '../app/(shop)/conta/page';
import Sell from '../app/(shop)/vender/page';
import Messages from '../app/(shop)/mensagens/page';
import Login from '../app/login/page';
import Register from '../app/registar/page';
import AdminLayout from '../app/admin/layout';
import AdminHome from '../app/admin/page';
import AdminOrders from '../app/admin/orders/page';
import AdminStores from '../app/admin/stores/page';
import AdminPayments from '../app/admin/payments/page';
import AdminUsers from '../app/admin/users/page';
import AdminZones from '../app/admin/zones/page';
import AdminCouriers from '../app/admin/couriers/page';
import CourierLayout from '../app/estafeta/layout';
import CourierHome from '../app/estafeta/page';
import CourierEarnings from '../app/estafeta/ganhos/page';
import MerchantHome from '../app/merchant/page';
import StoreLayout from '../app/merchant/[storeId]/layout';
import MOrders from '../app/merchant/[storeId]/page';
import MProducts from '../app/merchant/[storeId]/products/page';
import MStock from '../app/merchant/[storeId]/stock/page';
import MFinance from '../app/merchant/[storeId]/finance/page';
import MStaff from '../app/merchant/[storeId]/staff/page';
import MSettings from '../app/merchant/[storeId]/settings/page';
import MMessages from '../app/merchant/[storeId]/mensagens/page';

type L = ComponentType<{ children: ReactNode }>;
const routes: [string, ComponentType, L?][] = [
  ['/', Home, ShopLayout], ['/pesquisa', Search, ShopLayout], ['/produto/:id', Product, ShopLayout], ['/loja/:slug', Store, ShopLayout],
  ['/lojas', Stores, ShopLayout], ['/carrinho', Cart, ShopLayout], ['/checkout', Checkout, ShopLayout], ['/encomendas', Orders, ShopLayout],
  ['/encomendas/:id', Order, ShopLayout], ['/conta', Account, ShopLayout], ['/vender', Sell, ShopLayout], ['/mensagens', Messages, ShopLayout],
  ['/login', Login], ['/registar', Register],
  ['/admin', AdminHome, AdminLayout], ['/admin/orders', AdminOrders, AdminLayout], ['/admin/stores', AdminStores, AdminLayout],
  ['/admin/payments', AdminPayments, AdminLayout], ['/admin/users', AdminUsers, AdminLayout], ['/admin/zones', AdminZones, AdminLayout], ['/admin/couriers', AdminCouriers, AdminLayout],
  ['/estafeta', CourierHome, CourierLayout], ['/estafeta/ganhos', CourierEarnings, CourierLayout],
  ['/merchant', MerchantHome], ['/merchant/:storeId', MOrders, StoreLayout], ['/merchant/:storeId/products', MProducts, StoreLayout],
  ['/merchant/:storeId/stock', MStock, StoreLayout], ['/merchant/:storeId/finance', MFinance, StoreLayout],
  ['/merchant/:storeId/staff', MStaff, StoreLayout], ['/merchant/:storeId/settings', MSettings, StoreLayout], ['/merchant/:storeId/mensagens', MMessages, StoreLayout],
];

function match(path: string) {
  const parts = path.replace(/\/+$/, '').split('/').filter(Boolean);
  for (const [pattern, Page, Layout] of routes) {
    const ps = pattern.split('/').filter(Boolean);
    if (ps.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (ps.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = decodeURIComponent(parts[i])), true) : p === parts[i]))) return { Page, Layout, params };
  }
  return null;
}

function App() {
  const loc = useLocationState();
  const m = match(loc.path) ?? match('/')!;
  const { Page, Layout } = m;
  // Key by path so each page mounts fresh, like a Next.js navigation.
  const page = <Suspense><Page key={loc.path} /></Suspense>;
  return (
    <Provider value={{ ...loc, params: m.params }}>
      <Providers>
        <PreviewBar />
        {Layout ? <Layout key={Layout === StoreLayout ? m.params.storeId : undefined}>{page}</Layout> : page}
      </Providers>
    </Provider>
  );
}

export function start() {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
}
