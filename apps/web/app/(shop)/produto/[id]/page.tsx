'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Chip, Field, State } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { rememberViewed } from '@/lib/area';
import { CartLine, useCart } from '@/lib/cart';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { t, kz, name } = useT();
  const { user } = useSession();
  const cart = useCart();
  const router = useRouter();
  const p = useApi(`/catalog/products/${id}`);
  const [img, setImg] = useState(0);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [personalization, setPersonalization] = useState('');
  const [fav, setFav] = useState(false);

  useEffect(() => {
    if (!p.data) return;
    rememberViewed(p.data.id);
    setFav(p.data.isFavorite);
    setVariantId(p.data.variants.find((v: any) => v.inStock)?.id ?? null);
    document.title = `${p.data.name} · EntreLaços`;
  }, [p.data]);

  const product = p.data;
  const variant = product?.variants.find((v: any) => v.id === variantId);
  const unit = product ? product.price + (variant?.priceDelta ?? 0) : 0;
  const store = product?.store;

  function addToCart(goToCart: boolean) {
    if (!product || !variant) return;
    const line: CartLine = {
      productId: product.id, variantId: variant.id, name: product.name, variantName: product.variants.length > 1 ? variant.name : undefined,
      image: product.images[0], unitPrice: unit, quantity: qty, personalization: personalization.trim() || undefined,
    };
    const ref = { id: store.id, name: store.name, slug: store.slug };
    if (cart.add(ref, line) === 'other-store') {
      if (!confirm(t('replaceCart'))) return;
      cart.replaceWith(ref, line);
    }
    router.push(goToCart ? '/carrinho' : '/checkout');
  }

  async function toggleFav() {
    if (!user) return router.push(`/login?next=/produto/${id}`);
    setFav(!fav);
    await api(`/me/favorites/${id}`, { method: fav ? 'DELETE' : 'PUT' }).catch(() => setFav(fav));
  }

  const prep = product && (product.prepTimeMins >= 120 ? `${Math.round(product.prepTimeMins / 60)} ${t('hours')}` : `${product.prepTimeMins} ${t('minutes')}`);
  const canBuy = !!variant && product?.isAvailable;

  return (
    <State loading={p.loading && !product} error={!product ? p.error : null} onRetry={p.reload}>
      {product && (
        <>
          <nav className="crumbs small">
            <Link href="/">{t('home')}</Link> / <Link href={`/pesquisa?category=${product.category.slug}`}>{name(product.category)}</Link> / <span>{product.name}</span>
          </nav>
          <div className="product">
            <div className="gallery">
              <div className="gmain">
                {product.images[img] ? <img src={product.images[img]} alt={product.name} /> : <div className="noimg"><Icon name="gift" size={64} /></div>}
              </div>
              {product.images.length > 1 && (
                <div className="gthumbs">
                  {product.images.map((u: string, i: number) => (
                    <button key={u} className={i === img ? 'on' : ''} onClick={() => setImg(i)}><img src={u} alt="" /></button>
                  ))}
                </div>
              )}
            </div>

            <div className="pinfo">
              <div className="row between nowrap">
                <h1>{product.name}</h1>
                <button className={`fav${fav ? ' on' : ''}`} onClick={toggleFav} aria-label={t('favorites')} aria-pressed={fav}><Icon name="heart" size={22} filled={fav} /></button>
              </div>
              <div className="row price-row">
                <span className="big-price">{kz(unit)}</span>
                {product.compareAtPrice && <s className="muted">{kz(product.compareAtPrice)}</s>}
              </div>
              <Link href={`/loja/${store.slug}`} className="store-line">
                {store.logoUrl ? <img src={store.logoUrl} alt="" /> : <Icon name="store" size={20} />}
                <span>{t('from')} <b>{store.name}</b> · {store.municipality}</span>
              </Link>
              <Link href={`/mensagens?loja=${store.id}`} className="small chat-link"><Icon name="chat" size={16} /> {t('messageStore')}</Link>
              <div className="meta small muted">
                <span>⏱ {t('prepTime')}: {prep}</span>
                {store.offersPlatformDelivery && <span className="row" style={{ gap: 6 }}><Icon name="bike" size={16} />{t('platformDelivery')}</span>}
                {store.offersStoreDelivery && <span className="row" style={{ gap: 6 }}><Icon name="truck" size={16} />{t('storeDelivery')}</span>}
                {store.offersPickup && <span className="row" style={{ gap: 6 }}><Icon name="store" size={16} />{t('pickup')}</span>}
                {store.giftWrapFee != null && <span className="row" style={{ gap: 6 }}><Icon name="ribbon" size={16} />{t('addGiftWrap')} +{kz(store.giftWrapFee)}</span>}
              </div>
              <p className="desc">{product.description}</p>

              {product.occasions.length > 0 && (
                <div className="row" style={{ marginBottom: 16 }}>
                  {product.occasions.map((o: any) => <Link key={o.id} href={`/pesquisa?occasion=${o.slug}`} className="chip">{name(o)}</Link>)}
                </div>
              )}

              {product.variants.length > 1 && (
                <div className="field">
                  <label>{t('options')}</label>
                  <div className="row">
                    {product.variants.map((v: any) => (
                      <Chip key={v.id} on={v.id === variantId} disabled={!v.inStock} onClick={() => setVariantId(v.id)}>
                        {v.name}{v.priceDelta ? ` (+${kz(v.priceDelta)})` : ''}{v.inStock ? '' : ` · ${t('outOfStock')}`}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
              {product.isPersonalizable && (
                <Field label={t('personalization')}>
                  <input placeholder={t('personalizationHint')} value={personalization} maxLength={200} onChange={(e) => setPersonalization(e.target.value)} />
                </Field>
              )}
              <div className="field">
                <label>{t('quantity')}</label>
                <div className="qty">
                  <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="−">−</button>
                  <span>{qty}</span>
                  <button onClick={() => setQty(Math.min(20, qty + 1))} aria-label="+">+</button>
                </div>
              </div>
              <div className="row buy">
                <button className="btn lg" disabled={!canBuy} onClick={() => addToCart(true)}>
                  {canBuy ? `${t('addToCart')} · ${kz(unit * qty)}` : t('outOfStock')}
                </button>
                {canBuy && <button className="btn lg ghost" onClick={() => addToCart(false)}>{t('orderNow')}</button>}
              </div>
            </div>
          </div>
        </>
      )}
    </State>
  );
}
