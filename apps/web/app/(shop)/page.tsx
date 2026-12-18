'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CAT_EMOJI, ProductCardData, Rail, Section, State, StoreCard } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { recentlyViewed, useArea } from '@/lib/area';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { LogoMark } from '@/components/brand';
import { Icon } from '@/components/icons';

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
          <span className="blob a" /><span className="blob b" />
          <div className="heart-bg"><LogoMark size={300} /></div>
          <span className="eyebrow"><b>{t('heroKickerTag')}</b>{t('heroKicker')}</span>
          <h1>{t('heroTitleA')} <em>{t('heroTitleEm')}</em></h1>
          <p>{t('heroSub')}</p>
          <div className="row">
            <Link href="/pesquisa" className="btn lg">{t('explore')} <Icon name="arrow" size={18} /></Link>
            {!user && <Link href="/registar" className="btn lg light">{t('register')}</Link>}
          </div>
          <div className="hero-trust">
            <span><Icon name="shield" size={16} />{t('heroTrust1')}</span>
            <span><Icon name="card" size={16} />{t('heroTrust2')}</span>
            <span><Icon name="heart" size={16} />{t('heroTrust3')}</span>
          </div>
        </div>
        {d?.banners?.length > 0 && (
          <div className="banners">
            {d.banners.map((b: any) => (
              <Link key={b.id} href={bannerHref(b.link)} className="banner" style={{ backgroundImage: `linear-gradient(180deg, transparent 25%, rgba(23,11,18,.88)), url(${b.imageUrl})` }}>
                <b>{b.title}</b>
                {b.subtitle && <span>{b.subtitle}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      {d?.occasions?.length > 0 && (
        <div className="marquee" aria-label={t('occasionsMarquee')}>
          <div className="track">
            {[...d.occasions, ...d.occasions].map((o: any, i: number) => (
              <Link key={i} href={`/pesquisa?occasion=${o.slug}`} tabIndex={i >= d.occasions.length ? -1 : undefined}>{o.emoji} {name(o)}</Link>
            ))}
          </div>
        </div>
      )}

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

            <section className="steps" aria-label={t('howTitle')}>
              {([['gift', 'step1T', 'step1P'], ['heart', 'step2T', 'step2P'], ['bike', 'step3T', 'step3P']] as const).map(([ico, ti, p]) => (
                <div key={ti} className="step">
                  <div className="ico-wrap"><Icon name={ico} size={24} /></div>
                  <h3>{t(ti)}</h3>
                  <p>{t(p)}</p>
                </div>
              ))}
            </section>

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
              <LogoMark size={220} animate={false} />
              <div>
                <h2>{t('sellWithUs')}</h2>
                <p>{t('sellPitch')}</p>
              </div>
              <Link href="/vender" className="btn lg gold">{t('applyStore')} <Icon name="arrow" size={18} /></Link>
            </section>
          </>
        )}
      </State>
    </>
  );
}
