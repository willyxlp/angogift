'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPicker, type Place } from '@/components/shop/Map';
import { Chip, Field, Toggle } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useCart } from '@/lib/cart';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

const WINDOWS = ['09:00–12:00', '12:00–15:00', '15:00–18:00'];
type Fulfilment = 'PLATFORM_DELIVERY' | 'STORE_DELIVERY' | 'PICKUP';

/** Next 7 days in Luanda time (UTC+1, no DST). */
function nextDays(locale: string) {
  const out: { iso: string; label: string }[] = [];
  const now = new Date(Date.now() + 60 * 60_000);
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    const label = i === 0 ? (locale === 'pt' ? 'Hoje' : 'Today') : i === 1 ? (locale === 'pt' ? 'Amanhã' : 'Tomorrow')
      : d.toLocaleDateString(locale === 'pt' ? 'pt-PT' : 'en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
    out.push({ iso, label });
  }
  return out;
}

export default function Checkout() {
  const { t, kz, locale } = useT();
  const router = useRouter();
  const { user, ready } = useSession();
  const { cart, clear } = useCart();
  const { municipality: area } = useArea();
  const idempotencyKey = useRef(typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).current;

  const storeInfo = useApi(cart ? `/catalog/products/${cart.lines[0].productId}` : null);
  const zones = useApi<any[]>('/catalog/zones');
  const addresses = useApi<any[]>(user ? '/me/addresses' : null);
  const methods = useApi<string[]>('/payments/methods');
  const store = storeInfo.data?.store;

  const [fulfilment, setFulfilment] = useState<Fulfilment>('PLATFORM_DELIVERY');
  const [municipality, setMunicipality] = useState(area);
  const [street, setStreet] = useState('');
  const [reference, setReference] = useState('');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [isGift, setIsGift] = useState(true);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [hideSender, setHideSender] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [win, setWin] = useState(WINDOWS[0]);
  const [notes, setNotes] = useState('');
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [method, setMethod] = useState('MULTICAIXA_EXPRESS');
  const [mcxPhone, setMcxPhone] = useState('');
  const [quote, setQuote] = useState<any>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = useMemo(() => nextDays(locale), [locale]);

  useEffect(() => { if (ready && !user) router.replace('/login?next=/checkout'); }, [ready, user, router]);
  useEffect(() => { if (user && !mcxPhone) setMcxPhone(user.phone); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!store) return;
    if (store.offersPlatformDelivery) setFulfilment('PLATFORM_DELIVERY');
    else if (store.offersStoreDelivery) setFulfilment('STORE_DELIVERY');
    else setFulfilment('PICKUP');
  }, [store]);
  useEffect(() => {
    const def = addresses.data?.find((a) => a.isDefault);
    if (def && !street) pickAddress(def);
  }, [addresses.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (methods.data?.length && !methods.data.includes(method)) setMethod(methods.data[0]); }, [methods.data, method]);

  function pickAddress(a: any) {
    setMunicipality(a.municipality); setStreet(a.street); setReference(a.reference ?? '');
    setPin(a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : null);
  }
  /** A pin on the map fills in the street and municipality when the lookup finds them. */
  function onPick(p: Place) {
    setPin({ lat: p.lat, lng: p.lng });
    if (p.street) setStreet([p.street, p.neighbourhood].filter(Boolean).join(', '));
    if (p.municipality && zones.data?.some((z) => z.municipality === p.municipality)) setMunicipality(p.municipality);
  }

  const body = cart && {
    storeId: cart.storeId,
    items: cart.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity, personalization: l.personalization })),
    fulfilment,
    ...(fulfilment !== 'PICKUP' && { deliveryMunicipality: municipality, deliveryAddress: street || undefined, deliveryReference: reference || undefined, ...(pin && { deliveryLat: pin.lat, deliveryLng: pin.lng }) }),
    isGift,
    ...(isGift && { recipientName: recipientName || undefined, recipientPhone: recipientPhone || undefined, giftMessage: giftMessage || undefined, hideSender }),
    giftWrap,
    ...(day && { scheduledFor: `${day}T${win.slice(0, 5)}:00+01:00`, windowLabel: win }),
    notes: notes || undefined,
    couponCode: appliedCoupon || undefined,
  };

  // Re-price on the server whenever anything that changes the total changes.
  const quoteKey = JSON.stringify([fulfilment, municipality, giftWrap, appliedCoupon, cart?.lines]);
  useEffect(() => {
    if (!body || !user) return;
    const timer = setTimeout(() => {
      api('/orders/quote', { body })
        .then((q) => { setQuote(q); setQuoteError(null); })
        .catch((e) => { setQuote(null); setQuoteError(e.message); if (appliedCoupon && /código|code/i.test(e.message)) setAppliedCoupon(''); });
    }, 250);
    return () => clearTimeout(timer);
  }, [quoteKey, user]); // eslint-disable-line react-hooks/exhaustive-deps

  async function place() {
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api('/orders', { body, headers: { 'Idempotency-Key': idempotencyKey } });
      try {
        await api(`/orders/${order.id}/pay`, { body: { method, ...(method === 'MULTICAIXA_EXPRESS' && { phone: mcxPhone }) } });
      } catch {
        // The order exists; its page lets the customer retry the payment.
      }
      clear();
      router.replace(`/encomendas/${order.id}?novo=1`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (!cart) {
    return <div className="empty card big-empty"><h2>{t('emptyCart')}</h2><Link href="/pesquisa" className="btn lg">{t('explore')}</Link></div>;
  }
  if (!user) return <div className="empty">{t('loginRequired')}</div>;

  const option = (v: Fulfilment, label: string, enabled: boolean) => enabled && <Chip key={v} on={fulfilment === v} onClick={() => setFulfilment(v)}>{label}</Chip>;

  return (
    <div className="two-col checkout">
      <div className="stack">
        <h1>{t('checkout')}</h1>
        <section className="card">
          <h2>{t('howToReceive')}</h2>
          <div className="row">
            {option('PLATFORM_DELIVERY', t('platformDelivery'), !!store?.offersPlatformDelivery)}
            {option('STORE_DELIVERY', t('storeDelivery'), !!store?.offersStoreDelivery)}
            {option('PICKUP', t('pickup'), !!store?.offersPickup)}
          </div>
        </section>

        <section className="card">
          <Toggle checked={isGift} onChange={setIsGift} label={<h2 style={{ margin: 0 }}>{t('isGift')}</h2>} />
          {isGift && (
            <div className="grid k2" style={{ marginTop: 12 }}>
              <Field label={t('recipientName')}><input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} /></Field>
              <Field label={t('recipientPhone')}><input value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} inputMode="tel" placeholder="923 000 000" /></Field>
              <Field label={t('giftMessage')} className="span2"><textarea value={giftMessage} maxLength={500} onChange={(e) => setGiftMessage(e.target.value)} /></Field>
              <div className="span2"><Toggle checked={hideSender} onChange={setHideSender} label={t('hideSender')} /></div>
            </div>
          )}
          {store?.giftWrapFee != null && (
            <div style={{ marginTop: 10 }}><Toggle checked={giftWrap} onChange={setGiftWrap} label={`${t('addGiftWrap')} (+${kz(store.giftWrapFee)})`} /></div>
          )}
        </section>

        {fulfilment !== 'PICKUP' ? (
          <section className="card">
            <h2>{t('address')}</h2>
            {!!addresses.data?.length && (
              <div className="row" style={{ marginBottom: 12 }}>
                {addresses.data.map((a) => (
                  <Chip key={a.id} on={a.street === street} onClick={() => pickAddress(a)}>
                    {a.label} · {a.municipality}
                  </Chip>
                ))}
              </div>
            )}
            <div style={{ marginBottom: 12 }}><MapPicker value={pin} onPick={onPick} /></div>
            <div className="grid k2">
              <Field label={t('municipality')}>
                <select value={municipality} onChange={(e) => setMunicipality(e.target.value)}>
                  {!zones.data?.some((z) => z.municipality === municipality) && <option>{municipality}</option>}
                  {zones.data?.map((z) => <option key={z.id}>{z.municipality}</option>)}
                </select>
              </Field>
              <Field label={t('street')}><input value={street} onChange={(e) => setStreet(e.target.value)} /></Field>
              <Field label={t('reference')} className="span2"><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex.: ao lado da farmácia" /></Field>
            </div>
          </section>
        ) : (
          store && <section className="card"><h2>{t('pickup')}</h2><p style={{ margin: 0 }}>{store.name} · {store.municipality}</p></section>
        )}

        <section className="card">
          <h2>{t('when')}</h2>
          <div className="row">
            <Chip on={!day} onClick={() => setDay(null)}>{t('asap')}</Chip>
            {days.map((d) => <Chip key={d.iso} on={day === d.iso} onClick={() => setDay(d.iso)}>{d.label}</Chip>)}
          </div>
          {day && <div className="row" style={{ marginTop: 10 }}>{WINDOWS.map((w) => <Chip key={w} on={win === w} onClick={() => setWin(w)}>{w}</Chip>)}</div>}
          <div style={{ marginTop: 12 }}><Field label={t('notes')}><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
        </section>

        <section className="card">
          <h2>{t('payment')}</h2>
          <div className="row" style={{ marginBottom: 10 }}>
            {methods.data?.map((m) => <Chip key={m} on={method === m} onClick={() => setMethod(m)}>{m === 'MULTICAIXA_EXPRESS' ? <><Icon name="card" size={16} />{t('mcx')}</> : <><Icon name="money" size={16} />{t('cod')}</>}</Chip>)}
          </div>
          {method === 'MULTICAIXA_EXPRESS' && <Field label={t('mcxPhone')}><input value={mcxPhone} onChange={(e) => setMcxPhone(e.target.value)} inputMode="tel" /></Field>}
        </section>
      </div>

      <aside className="card summary sticky">
        <h2>{cart.storeName}</h2>
        {cart.lines.map((l) => (
          <div key={`${l.variantId}-${l.personalization ?? ''}`} className="row between nowrap small" style={{ marginBottom: 6 }}>
            <span>{l.quantity}× {l.name}{l.variantName ? ` (${l.variantName})` : ''}</span><span className="nowrap">{kz(l.unitPrice * l.quantity)}</span>
          </div>
        ))}
        <form className="row nowrap" style={{ margin: '12px 0' }} onSubmit={(e) => { e.preventDefault(); setAppliedCoupon(coupon.trim().toUpperCase()); }}>
          <input placeholder={t('coupon')} aria-label={t('coupon')} value={coupon} onChange={(e) => setCoupon(e.target.value)} style={{ textTransform: 'uppercase' }} />
          <button className="btn ghost">{t('apply')}</button>
        </form>
        {quoteError && <div className="alert">{quoteError}</div>}
        {quote && (
          <div className="totals">
            <div className="row between"><span className="muted">{t('subtotal')}</span><span>{kz(quote.subtotal)}</span></div>
            {quote.discount > 0 && <div className="row between"><span className="muted">{t('discount')} ({appliedCoupon})</span><span>−{kz(quote.discount)}</span></div>}
            {fulfilment !== 'PICKUP' && <div className="row between"><span className="muted">{t('delivery')}</span><span>{kz(quote.deliveryFee)}</span></div>}
            {quote.giftWrapFee > 0 && <div className="row between"><span className="muted">{t('giftWrap')}</span><span>{kz(quote.giftWrapFee)}</span></div>}
            <div className="row between total"><b>{t('total')}</b><b className="brand-c">{kz(quote.total)}</b></div>
          </div>
        )}
        {error && <div className="alert">{error}</div>}
        <button className="btn lg block" onClick={place} disabled={!quote || busy}>
          {busy ? t('loading') : quote ? `${t('placeOrder')} · ${kz(quote.total)}` : t('placeOrder')}
        </button>
      </aside>
    </div>
  );
}
