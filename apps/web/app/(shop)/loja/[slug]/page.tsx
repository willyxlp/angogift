'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Chip, ProductGrid, State } from '@/components/shop/ui';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/icons';

const DAYS_PT: Record<string, string> = { mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb', sun: 'Dom' };
const DAYS_EN: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

export default function StorePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, kz, name, locale } = useT();
  const s = useApi(`/catalog/stores/${slug}`);
  const [cat, setCat] = useState<string | null>(null);
  const store = s.data;
  useEffect(() => { if (store) document.title = `${store.name} · EntreLaços`; }, [store]);

  const cats: { slug: string; namePt: string; nameEn: string }[] = store
    ? [...new Map(store.products.map((p: any) => [p.category.slug, p.category])).values()] as any
    : [];
  const products = store?.products.filter((p: any) => !cat || p.category.slug === cat) ?? [];
  const hours = store?.openingHours as Record<string, [string, string] | null> | null;
  const days = locale === 'pt' ? DAYS_PT : DAYS_EN;

  return (
    <State loading={s.loading && !store} error={!store ? s.error : null} onRetry={s.reload}>
      {store && (
        <>
          <div className="store-hero" style={store.coverUrl ? { backgroundImage: `linear-gradient(180deg, transparent, rgba(31,27,36,.7)), url(${store.coverUrl})` } : undefined}>
            <div className="store-id">
              {store.logoUrl ? <img src={store.logoUrl} alt="" /> : <div className="slogo noimg"><Icon name="store" size={30} /></div>}
              <div>
                <h1>{store.name}</h1>
                <div className="row" style={{ gap: 6 }}><Icon name="pin" size={16} />{store.municipality} · {store.address}</div>
              </div>
            </div>
          </div>
          <div className="store-layout">
            <div>
              <p className="desc">{store.description}</p>
              {cats.length > 1 && (
                <div className="row" style={{ marginBottom: 14 }}>
                  <Chip on={!cat} onClick={() => setCat(null)}>{t('products')} ({store.products.length})</Chip>
                  {cats.map((c) => <Chip key={c.slug} on={cat === c.slug} onClick={() => setCat(c.slug)}>{name(c)}</Chip>)}
                </div>
              )}
              {products.length ? <ProductGrid items={products.map((p: any) => ({ ...p, store: { name: store.name } }))} /> : <div className="empty card">{t('noResults')}</div>}
            </div>
            <aside className="card store-side">
              <h3>{t('howToReceive')}</h3>
              <ul className="plain">
                {store.offersPlatformDelivery && <li className="row" style={{ gap: 8 }}><Icon name="bike" size={16} />{t('platformDelivery')}</li>}
                {store.offersStoreDelivery && <li className="row" style={{ gap: 8 }}><Icon name="truck" size={16} />{t('storeDelivery')}</li>}
                {store.offersPickup && <li className="row" style={{ gap: 8 }}><Icon name="store" size={16} />{t('pickup')}</li>}
                {store.giftWrapFee != null && <li className="row" style={{ gap: 8 }}><Icon name="ribbon" size={16} />{t('addGiftWrap')} +{kz(store.giftWrapFee)}</li>}
                {store.minOrderValue > 0 && <li className="row" style={{ gap: 8 }}><Icon name="receipt" size={16} />{t('minOrder')}: {kz(store.minOrderValue)}</li>}
              </ul>
              {hours && (
                <>
                  <h3>{t('openingHours')}</h3>
                  <table className="hours">
                    <tbody>
                      {Object.entries(days).map(([k, l]) => (
                        <tr key={k}><td>{l}</td><td>{hours[k] ? `${hours[k]![0]}–${hours[k]![1]}` : '—'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              <Link className="btn ghost block" style={{ margin: '12px 0' }} href={`/mensagens?loja=${store.id}`}><Icon name="chat" size={18} /> {t('messageStore')}</Link>
              {store.policies && <><h3>{t('policies')}</h3><p className="small muted">{store.policies}</p></>}
            </aside>
          </div>
        </>
      )}
    </State>
  );
}
