'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { useArea } from '@/lib/area';
import { useCart } from '@/lib/cart';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Wordmark } from '@/components/brand';
import { Icon } from '@/components/icons';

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
      <Icon name="search" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} aria-label={t('search')} />
      <button className="go" aria-label={t('search')}><Icon name="arrow" size={18} /></button>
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
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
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

  const announce = [t('announce1'), t('announce2'), t('announce3'), t('announce4')];
  return (
    <>
      <div className="announce" aria-hidden="true">
        <div className="track">{[...announce, ...announce, ...announce, ...announce].map((a, i) => <span key={i}>{a}</span>)}</div>
      </div>
      <header className={`hdr${scrolled ? ' scrolled' : ''}`}>
        <div className="hdr-in">
          <Link href="/" className="brand" aria-label="EntreLaços"><Wordmark size={34} /></Link>
          <label className="harea" title={t('deliverTo')}>
            <span className="pin"><Icon name="pin" size={16} /></span>
            <span className="lbl">
              <small>{t('deliverTo')}</small>
              <select value={municipality} onChange={(e) => setMunicipality(e.target.value)} aria-label={t('deliverTo')}>
                {!zones.data?.some((z) => z.municipality === municipality) && <option>{municipality}</option>}
                {zones.data?.map((z) => <option key={z.id}>{z.municipality}</option>)}
              </select>
            </span>
          </label>
          <Suspense fallback={<div className="hsearch" />}><SearchBox /></Suspense>
          <nav className="hnav">
            <Link href="/lojas" className={path.startsWith('/loja') ? 'on' : ''} title={t('stores')}><Icon name="store" size={18} /><span className="nl">{t('stores')}</span></Link>
            {user && <Link href="/encomendas" className={path.startsWith('/encomendas') ? 'on' : ''} title={t('orders')}><Icon name="gift" size={18} /><span className="nl">{t('orders')}</span></Link>}
            {user && (
              <Link href="/mensagens" className={`hmsg${path.startsWith('/mensagens') ? ' on' : ''}`} title={t('messages')} aria-label={`${t('messages')}${unread.data?.count ? ` (${unread.data.count})` : ''}`}>
                <Icon name="chat" size={18} /><span className="nl">{t('messages')}</span>{!!unread.data?.count && <span className="nav-badge">{unread.data.count}</span>}
              </Link>
            )}
            <button className="lang" onClick={() => setLocale(locale === 'pt' ? 'en' : 'pt')} title={t('language')}><Icon name="globe" size={14} />{locale === 'pt' ? 'EN' : 'PT'}</button>
            <Link href="/carrinho" className="hcart" aria-label={t('cart')}><Icon name="bag" size={20} />{count > 0 && <span className="count" key={count}>{count}</span>}</Link>
            {user ? (
              <div className="hmenu" ref={menuRef}>
                <button className="avatar" onClick={() => setMenu(!menu)} aria-expanded={menu}>{user.name.slice(0, 1).toUpperCase()}</button>
                {menu && (
                  <div className="dropdown">
                    <div className="dd-head"><b>{user.name}</b><div className="small muted">{user.phone}</div></div>
                    <Link href="/conta"><Icon name="user" size={18} />{t('account')}</Link>
                    <Link href="/encomendas"><Icon name="gift" size={18} />{t('myOrders')}</Link>
                    <Link href="/mensagens"><Icon name="chat" size={18} />{t('messages')}</Link>
                    <Link href="/conta?tab=favorites"><Icon name="heart" size={18} />{t('favorites')}</Link>
                    {user.memberships.length > 0 && <Link href="/merchant"><Icon name="store" size={18} />{t('storePortal')}</Link>}
                    {user.role === 'COURIER' && <Link href="/estafeta"><Icon name="bike" size={18} />{t('courierPortal')}</Link>}
                    {user.role === 'ADMIN' && <Link href="/admin"><Icon name="shield" size={18} />{t('admin')}</Link>}
                    <button onClick={() => { signOut(); router.push('/'); }}><Icon name="logout" size={18} />{t('logout')}</button>
                  </div>
                )}
              </div>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn sm">{t('login')}</Link>
            )}
          </nav>
        </div>
      </header>
    </>
  );
}

export function Footer() {
  const { t } = useT();
  return (
    <footer className="ftr">
      <div className="ftr-in">
        <div>
          <Link href="/" className="brand"><Wordmark size={36} light animate={false} /></Link>
          <div className="ftr-big">{t('footerBigA')} <em>{t('footerBigEm')}</em></div>
          <p className="small">{t('footerNote')}</p>
        </div>
        <div>
          <h4>{t('explore')}</h4>
          <div className="ftr-links">
            <Link href="/lojas">{t('stores')}</Link>
            <Link href="/pesquisa">{t('gifts')}</Link>
            <Link href="/pesquisa?sort=popular">{t('popular')}</Link>
          </div>
        </div>
        <div>
          <h4>{t('forStores')}</h4>
          <div className="ftr-links">
            <Link href="/vender">{t('sellWithUs')}</Link>
            <Link href="/merchant">{t('storePortal')}</Link>
            <Link href="/estafeta">{t('courierPortal')}</Link>
          </div>
        </div>
        <div>
          <h4>{t('payment')}</h4>
          <div className="pay">
            <span><Icon name="card" size={16} />Multicaixa Express</span>
            <span><Icon name="money" size={16} />{t('cod')}</span>
            <span><Icon name="truck" size={16} />Luanda</span>
          </div>
        </div>
      </div>
      <div className="ftr-bottom">
        <span>© {new Date().getFullYear()} EntreLaços · {t('madeIn')}</span>
        <span>{t('footerTag')}</span>
      </div>
    </footer>
  );
}
