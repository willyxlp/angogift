'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { useArea } from '@/lib/area';
import { useCart } from '@/lib/cart';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

function SearchBox() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => { setQ(params.get('q') ?? ''); }, [params]);
  function submit(e: FormEvent) {
    e.preventDefault();
    router.push(`/pesquisa${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  }
  return (
    <form className="hsearch" onSubmit={submit} role="search">
      <span aria-hidden>🔍</span>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} aria-label={t('search')} />
    </form>
  );
}

export function Header() {
  const { t, locale, setLocale } = useT();
  const { count } = useCart();
  const { user, signOut } = useSession();
  const { municipality, setMunicipality } = useArea();
  const zones = useApi<{ id: string; municipality: string }[]>('/catalog/zones');
  const unread = useApi<{ count: number }>(user ? '/chats/unread' : null, 30_000);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => setMenu(false), [path]);
  // The messages page fires this after it marks a conversation as read.
  useEffect(() => {
    const r = () => unread.reload();
    window.addEventListener('ag-chat', r);
    return () => window.removeEventListener('ag-chat', r);
  }, [unread.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  return (
    <header className="hdr">
      <div className="hdr-in">
        <Link href="/" className="brand">Ango<span>Gift</span></Link>
        <label className="harea" title={t('deliverTo')}>
          <span className="small muted">📍 {t('deliverTo')}</span>
          <select value={municipality} onChange={(e) => setMunicipality(e.target.value)} aria-label={t('deliverTo')}>
            {!zones.data?.some((z) => z.municipality === municipality) && <option>{municipality}</option>}
            {zones.data?.map((z) => <option key={z.id}>{z.municipality}</option>)}
          </select>
        </label>
        <Suspense fallback={<div className="hsearch" />}><SearchBox /></Suspense>
        <nav className="hnav">
          <Link href="/lojas" className={path.startsWith('/loja') ? 'on' : ''}>{t('stores')}</Link>
          {user && <Link href="/encomendas" className={path.startsWith('/encomendas') ? 'on' : ''}>{t('orders')}</Link>}
          {user && (
            <Link href="/mensagens" className={`hmsg${path.startsWith('/mensagens') ? ' on' : ''}`} aria-label={`${t('messages')}${unread.data?.count ? ` (${unread.data.count})` : ''}`}>
              💬<span className="hide-sm"> {t('messages')}</span>{!!unread.data?.count && <span className="nav-badge">{unread.data.count}</span>}
            </Link>
          )}
          <button className="lang" onClick={() => setLocale(locale === 'pt' ? 'en' : 'pt')} title={t('language')}>{locale === 'pt' ? 'EN' : 'PT'}</button>
          <Link href="/carrinho" className="hcart" aria-label={t('cart')}>🛒{count > 0 && <span className="count">{count}</span>}</Link>
          {user ? (
            <div className="hmenu" ref={menuRef}>
              <button className="avatar" onClick={() => setMenu(!menu)} aria-expanded={menu}>{user.name.slice(0, 1).toUpperCase()}</button>
              {menu && (
                <div className="dropdown">
                  <div className="dd-head"><b>{user.name}</b><div className="small muted">{user.phone}</div></div>
                  <Link href="/conta">{t('account')}</Link>
                  <Link href="/encomendas">{t('myOrders')}</Link>
                  <Link href="/mensagens">{t('messages')}</Link>
                  <Link href="/conta?tab=favorites">{t('favorites')}</Link>
                  {user.memberships.length > 0 && <Link href="/merchant">{t('storePortal')}</Link>}
                  {user.role === 'COURIER' && <Link href="/estafeta">{t('courierPortal')}</Link>}
                  {user.role === 'ADMIN' && <Link href="/admin">{t('admin')}</Link>}
                  <button onClick={() => { signOut(); router.push('/'); }}>{t('logout')}</button>
                </div>
              )}
            </div>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn sm">{t('login')}</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useT();
  return (
    <footer className="ftr">
      <div className="ftr-in">
        <div>
          <div className="brand">Ango<span>Gift</span></div>
          <p className="small muted">{t('footerNote')}</p>
        </div>
        <div className="ftr-links">
          <Link href="/lojas">{t('stores')}</Link>
          <Link href="/pesquisa">{t('explore')}</Link>
          <Link href="/vender">{t('sellWithUs')}</Link>
          <Link href="/merchant">{t('storePortal')}</Link>
        </div>
        <div className="small muted">💳 Multicaixa Express · 💵 {t('cod')}<br />🛵 Luanda</div>
      </div>
    </footer>
  );
}
