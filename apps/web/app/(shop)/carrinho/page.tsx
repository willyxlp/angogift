'use client';
import Link from 'next/link';
import { useCart } from '@/lib/cart';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/icons';

export default function CartPage() {
  const { t, kz } = useT();
  const { cart, subtotal, setQty } = useCart();

  if (!cart) {
    return (
      <div className="empty card big-empty">
        <div className="empty-ico"><Icon name="bag" size={34} /></div>
        <h2>{t('emptyCart')}</h2>
        <p>{t('emptyCartHint')}</p>
        <Link href="/pesquisa" className="btn lg">{t('explore')}</Link>
      </div>
    );
  }

  return (
    <div className="two-col">
      <div className="card">
        <h1>{t('cart')}</h1>
        <p className="muted small">{t('from')} <Link href={cart.storeSlug ? `/loja/${cart.storeSlug}` : '/lojas'}><b>{cart.storeName}</b></Link></p>
        {cart.lines.map((l) => (
          <div key={`${l.variantId}-${l.personalization ?? ''}`} className="cart-line">
            <Link href={`/produto/${l.productId}`}>{l.image ? <img src={l.image} alt="" /> : <div className="noimg"><Icon name="gift" size={28} /></div>}</Link>
            <div className="grow">
              <Link href={`/produto/${l.productId}`} className="ink"><b>{l.name}</b></Link>
              {l.variantName && <div className="small muted">{l.variantName}</div>}
              {l.personalization && <div className="small muted">“{l.personalization}”</div>}
              <div className="small">{kz(l.unitPrice)}</div>
            </div>
            <div className="qty sm">
              <button onClick={() => setQty(l.variantId, l.personalization, l.quantity - 1)} aria-label="−">−</button>
              <span>{l.quantity}</span>
              <button onClick={() => setQty(l.variantId, l.personalization, l.quantity + 1)} aria-label="+">+</button>
            </div>
            <b className="line-total">{kz(l.unitPrice * l.quantity)}</b>
          </div>
        ))}
      </div>
      <aside className="card summary">
        <div className="row between"><span className="muted">{t('subtotal')}</span><b>{kz(subtotal)}</b></div>
        <p className="small muted">{t('delivery')}, {t('giftWrap').toLowerCase()} · {t('checkout').toLowerCase()}</p>
        <Link href="/checkout" className="btn lg block">{t('goToCheckout')}</Link>
        <Link href={cart.storeSlug ? `/loja/${cart.storeSlug}` : '/pesquisa'} className="btn ghost block" style={{ marginTop: 8 }}>{t('continueShopping')}</Link>
      </aside>
    </div>
  );
}
