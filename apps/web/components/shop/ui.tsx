'use client';
import Link from 'next/link';
import { cloneElement, ReactElement, ReactNode, useId } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/icons';
import { Skeleton } from '@/components/brand';

export type ProductCardData = {
  id: string; name: string; price: number; compareAtPrice?: number | null; images: string[]; isAvailable?: boolean;
  store: { name: string; slug?: string; municipality?: string };
};

/** Category icon keys (from the database) to line icons. */
export const CAT_ICON: Record<string, string> = {
  flower: 'flower', cake: 'cake', candy: 'candy', sparkles: 'sparkle', pen: 'pen', basket: 'basket', shirt: 'dress', phone: 'device', home: 'home',
};

export function ProductCard({ p }: { p: ProductCardData }) {
  const { kz, t } = useT();
  return (
    <Link href={`/produto/${p.id}`} className="pcard">
      <div className="pimg" data-cta={t('seeGift')}>
        {p.images[0] ? <img src={p.images[0]} alt={p.name} loading="lazy" /> : <div className="noimg"><Icon name="gift" size={40} /></div>}
        {p.isAvailable === false && <span className="soldout">{t('outOfStock')}</span>}
        {!!p.compareAtPrice && p.compareAtPrice > p.price && <span className="sale">−{Math.round((1 - p.price / p.compareAtPrice) * 100)}%</span>}
      </div>
      <div className="pname">{p.name}</div>
      <div className="pstore">{p.store.name}</div>
      <div className="pprice">
        <b>{kz(p.price)}</b>
        {!!p.compareAtPrice && <s>{kz(p.compareAtPrice)}</s>}
      </div>
    </Link>
  );
}

export function ProductGrid({ items }: { items: ProductCardData[] }) {
  return <div className="pgrid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
}

export function Section({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  const { t } = useT();
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {href && <Link href={href}>{t('seeAll')} <Icon name="arrow" size={16} /></Link>}
      </div>
      {children}
    </section>
  );
}

export function Rail({ items }: { items: ProductCardData[] }) {
  return <div className="rail">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
}

export function StoreCard({ s }: { s: { slug: string; name: string; logoUrl?: string | null; coverUrl?: string | null; municipality: string; description?: string } }) {
  return (
    <Link href={`/loja/${s.slug}`} className="scard">
      <div className="scover" style={s.coverUrl ? { backgroundImage: `url(${s.coverUrl})` } : undefined} />
      <div className="sbody">
        {s.logoUrl ? <img className="slogo" src={s.logoUrl} alt="" /> : <div className="slogo noimg"><Icon name="store" size={24} /></div>}
        <div>
          <div className="sname">{s.name}</div>
          <div className="small muted row" style={{ gap: 4 }}><Icon name="pin" size={14} />{s.municipality}</div>
        </div>
      </div>
    </Link>
  );
}

export function Chip({ on, onClick, children, disabled }: { on?: boolean; onClick?: () => void; children: ReactNode; disabled?: boolean }) {
  return <button type="button" className={`chip${on ? ' on' : ''}`} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function State({ loading, error, onRetry, children }: { loading?: boolean; error?: string | null; onRetry?: () => void; children?: ReactNode }) {
  const { t } = useT();
  if (error) return <div className="empty">{error}{onRetry && <div style={{ marginTop: 10 }}><button className="btn ghost" onClick={onRetry}>{t('retry')}</button></div>}</div>;
  if (loading) return <div aria-label={t('loading')}><Skeleton rows={4} cards /></div>;
  return <>{children}</>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i />
    </label>
  );
}

/** Label + control, linked by id so screen readers (and tests) find the field by its label. */
export function Field({ label, className, children }: { label: ReactNode; className?: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return (
    <div className={`field${className ? ` ${className}` : ''}`}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id })}
    </div>
  );
}
