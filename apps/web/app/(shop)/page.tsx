'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CAT_EMOJI, ProductCardData, Rail, Section, State, StoreCard } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { recentlyViewed, useArea } from '@/lib/area';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

const bannerHref = (link: string | null) => {
  if (!link) return '/pesquisa';
  const [kind, slug] = link.split(':');
  return kind === 'occasion' ? `/pesquisa?occasion=${slug}` : kind === 'category' ? `/pesquisa?category=${slug}` : kind === 'store' ? `/loja/${slug}` : '/pesquisa';
};

export default function Home() {
  const { t, name } = useT();
  const { municipality } = useArea();
  const { user } = useSession();
  const home = useApi(`/catalog/home?municipality=${encodeURIComponent(municipality)}`);
  const [recent, setRecent] = useState<ProductCardData[]>([]);

  useEffect(() => {
    const ids = recentlyViewed();
    if (!ids.length) return;
    api(`/catalog/products?ids=${ids.join(',')}&pageSize=10`)
      .then((res) => setRecent(ids.map((id) => res.items.find((p: ProductCardData) => p.id === id)).filter(Boolean)))
      .catch(() => {});
  }, []);

  const d = home.data;
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>{t('heroTitle')}</h1>
          <p>{t('heroSub')}</p>
          <div className="row">
            <Link href="/pesquisa" className="btn lg">{t('explore')}</Link>
            {!user && <Link href="/registar" className="btn lg light">{t('register')}</Link>}
          </div>
        </div>
        {d?.banners?.length > 0 && (
          <div className="banners">
            {d.banners.map((b: any) => (
              <Link key={b.id} href={bannerHref(b.link)} className="banner" style={{ backgroundImage: `linear-gradient(180deg, transparent 30%, rgba(31,27,36,.85)), url(${b.imageUrl})` }}>
                <b>{b.title}</b>
                {b.subtitle && <span>{b.subtitle}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      <State loading={home.loading && !d} error={!d ? home.error : null} onRetry={home.reload}>
        {d && (
          <>
            <Section title={t('categories')}>
              <div className="cats">
                {d.categories.map((c: any) => (
                  <Link key={c.id} href={`/pesquisa?category=${c.slug}`} className="cat">
                    <span className="cat-ico">{CAT_EMOJI[c.icon] ?? '🎁'}</span>
                    <span>{name(c)}</span>
                  </Link>
                ))}
              </div>
            </Section>

            {d.popular.length > 0 && <Section title={t('popular')} href="/pesquisa?sort=popular"><Rail items={d.popular} /></Section>}

            {d.nearbyStores.length > 0 && (
              <Section title={`${t('nearby')} · ${municipality}`} href="/lojas">
                <div className="sgrid">{d.nearbyStores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div>
              </Section>
            )}

            {d.recommended.length > 0 && <Section title={t('recommended')}><Rail items={d.recommended} /></Section>}

            {d.featuredStores.length > 0 && (
              <Section title={t('featuredStores')} href="/lojas">
                <div className="sgrid">{d.featuredStores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div>
              </Section>
            )}

            <Section title={t('occasions')}>
              <div className="occs">
                {d.occasions.map((o: any) => (
                  <Link key={o.id} href={`/pesquisa?occasion=${o.slug}`} className="occ">
                    <span>{o.emoji}</span>{name(o)}
                  </Link>
                ))}
              </div>
            </Section>

            {recent.length > 0 && <Section title={t('recentlyViewed')}><Rail items={recent} /></Section>}

            <section className="sell-cta">
              <div>
                <h2>{t('sellWithUs')}</h2>
                <p>{t('sellPitch')}</p>
              </div>
              <Link href="/vender" className="btn lg light">{t('applyStore')}</Link>
            </section>
          </>
        )}
      </State>
    </>
  );
}
