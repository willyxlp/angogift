import * as Crypto from 'expo-crypto';
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Chip, Field, s } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { useLocation } from '../lib/location';
import { colors } from '../lib/theme';

const WINDOWS = ['09:00–12:00', '12:00–15:00', '15:00–18:00'];

/** Next 7 days in Luanda time (UTC+1, no DST). */
function nextDays() {
  const out: { iso: string; label: string }[] = [];
  const now = new Date(Date.now() + 60 * 60_000);
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    out.push({ iso, label: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : d.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }) });
  }
  return out;
}

export default function Checkout() {
  const { t, kz } = useT();
  const { user } = useAuth();
  const { cart, clear } = useCart();
  const { municipality: area } = useLocation();
  const idempotencyKey = useRef(Crypto.randomUUID()).current;

  const storeInfo = useApi(cart ? `/catalog/products/${cart.lines[0].productId}` : null);
  const zones = useApi<any[]>('/catalog/zones');
  const addresses = useApi<any[]>(user ? '/me/addresses' : null);
  const methods = useApi<string[]>('/payments/methods');
  const store = storeInfo.data?.store;

  const [fulfilment, setFulfilment] = useState<'PLATFORM_DELIVERY' | 'STORE_DELIVERY' | 'PICKUP'>('PLATFORM_DELIVERY');
  const [municipality, setMunicipality] = useState(area);
  const [street, setStreet] = useState('');
  const [reference, setReference] = useState('');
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
  const [mcxPhone, setMcxPhone] = useState(user?.phone ?? '');
  const [quote, setQuote] = useState<any>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = useMemo(nextDays, []);

  // Pick the first fulfilment option the store actually offers.
  useEffect(() => {
    if (!store) return;
    if (store.offersPlatformDelivery) setFulfilment('PLATFORM_DELIVERY');
    else if (store.offersStoreDelivery) setFulfilment('STORE_DELIVERY');
    else setFulfilment('PICKUP');
  }, [store]);
  useEffect(() => {
    const def = addresses.data?.find((a) => a.isDefault);
    if (def && !street) { setMunicipality(def.municipality); setStreet(def.street); setReference(def.reference ?? ''); }
  }, [addresses.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = cart && {
    storeId: cart.storeId,
    items: cart.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity, personalization: l.personalization })),
    fulfilment,
    ...(fulfilment !== 'PICKUP' && { deliveryMunicipality: municipality, deliveryAddress: street || undefined, deliveryReference: reference || undefined }),
    isGift,
    ...(isGift && { recipientName: recipientName || undefined, recipientPhone: recipientPhone || undefined, giftMessage: giftMessage || undefined, hideSender }),
    giftWrap,
    ...(day && { scheduledFor: `${day}T${win.slice(0, 5)}:00+01:00`, windowLabel: win }),
    notes: notes || undefined,
    couponCode: appliedCoupon || undefined,
  };

  // Re-price whenever anything that affects the total changes.
  const quoteKey = JSON.stringify([fulfilment, municipality, giftWrap, appliedCoupon, cart?.lines]);
  useEffect(() => {
    if (!body) return;
    const timer = setTimeout(() => {
      api('/orders/quote', { body })
        .then((q) => { setQuote(q); setQuoteError(null); })
        .catch((e) => { setQuote(null); setQuoteError(e.message); if (appliedCoupon && /código/i.test(e.message)) setAppliedCoupon(''); });
    }, 300);
    return () => clearTimeout(timer);
  }, [quoteKey]); // eslint-disable-line react-hooks/exhaustive-deps

  async function place() {
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api('/orders', { body, headers: { 'Idempotency-Key': idempotencyKey } });
      try {
        await api(`/orders/${order.id}/pay`, { body: { method, ...(method === 'MULTICAIXA_EXPRESS' && { phone: mcxPhone }) } });
      } catch {
        // Order exists; the tracking screen lets the customer retry payment.
      }
      clear();
      router.replace(`/order/${order.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!cart) return <View style={[s.screen, s.center]}><Text>{t('emptyCart')}</Text></View>;

  const option = (v: typeof fulfilment, label: string, enabled: boolean) =>
    enabled && <Chip key={v} label={label} on={fulfilment === v} onPress={() => setFulfilment(v)} />;

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: t('checkout') }} />
      <ScrollView contentContainerStyle={[s.pad, { gap: 14, paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <Text style={[s.h2, { marginBottom: 10 }]}>{t('howToReceive')}</Text>
          <View style={[s.row, { flexWrap: 'wrap' }]}>
            {option('PLATFORM_DELIVERY', `🛵 ${t('platformDelivery')}`, !!store?.offersPlatformDelivery)}
            {option('STORE_DELIVERY', `🚚 ${t('storeDelivery')}`, !!store?.offersStoreDelivery)}
            {option('PICKUP', `🏪 ${t('pickup')}`, !!store?.offersPickup)}
          </View>
        </View>

        <View style={s.card}>
          <View style={s.between}><Text style={s.h2}>🎁 {t('isGift')}</Text><Switch value={isGift} onValueChange={setIsGift} trackColor={{ true: colors.brand }} thumbColor="#fff" /></View>
          {isGift && (
            <View style={{ marginTop: 12 }}>
              <Field label={t('recipientName')} value={recipientName} onChangeText={setRecipientName} />
              <Field label={t('recipientPhone')} value={recipientPhone} onChangeText={setRecipientPhone} keyboardType="phone-pad" placeholder="923 000 000" />
              <Field label={t('giftMessage')} value={giftMessage} onChangeText={setGiftMessage} multiline maxLength={500} />
              <View style={s.between}><Text style={{ color: colors.ink }}>{t('hideSender')}</Text><Switch value={hideSender} onValueChange={setHideSender} trackColor={{ true: colors.brand }} thumbColor="#fff" /></View>
            </View>
          )}
          {store?.giftWrapFee != null && (
            <View style={[s.between, { marginTop: 10 }]}><Text style={{ color: colors.ink }}>🎀 {t('addGiftWrap')} (+{kz(store.giftWrapFee)})</Text><Switch value={giftWrap} onValueChange={setGiftWrap} trackColor={{ true: colors.brand }} thumbColor="#fff" /></View>
          )}
        </View>

        {fulfilment !== 'PICKUP' && (
          <View style={s.card}>
            <Text style={[s.h2, { marginBottom: 10 }]}>{t('address')}</Text>
            {!!addresses.data?.length && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
                {addresses.data.map((a) => (
                  <Chip key={a.id} label={`${a.label} · ${a.municipality}`} on={a.street === street}
                    onPress={() => { setMunicipality(a.municipality); setStreet(a.street); setReference(a.reference ?? ''); }} />
                ))}
              </ScrollView>
            )}
            <Text style={s.label}>{t('municipality')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
              {zones.data?.map((z) => <Chip key={z.id} label={z.municipality} on={z.municipality === municipality} onPress={() => setMunicipality(z.municipality)} />)}
            </ScrollView>
            <Field label={t('street')} value={street} onChangeText={setStreet} />
            <Field label={t('reference')} value={reference} onChangeText={setReference} placeholder="Ex.: ao lado da farmácia" />
          </View>
        )}

        <View style={s.card}>
          <Text style={[s.h2, { marginBottom: 10 }]}>{t('when')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label={t('asap')} on={!day} onPress={() => setDay(null)} />
            {days.map((d) => <Chip key={d.iso} label={d.label} on={day === d.iso} onPress={() => setDay(d.iso)} />)}
          </ScrollView>
          {day && <View style={[s.row, { marginTop: 10, flexWrap: 'wrap' }]}>{WINDOWS.map((w) => <Chip key={w} label={w} on={win === w} onPress={() => setWin(w)} />)}</View>}
          <View style={{ marginTop: 12 }}><Field label={t('notes')} value={notes} onChangeText={setNotes} /></View>
        </View>

        <View style={s.card}>
          <Text style={[s.h2, { marginBottom: 10 }]}>{t('payment')}</Text>
          <View style={[s.row, { flexWrap: 'wrap', marginBottom: 10 }]}>
            {methods.data?.map((m) => <Chip key={m} label={m === 'MULTICAIXA_EXPRESS' ? `💳 ${t('mcx')}` : `💵 ${t('cod')}`} on={method === m} onPress={() => setMethod(m)} />)}
          </View>
          {method === 'MULTICAIXA_EXPRESS' && <Field label={t('mcxPhone')} value={mcxPhone} onChangeText={setMcxPhone} keyboardType="phone-pad" />}
          <View style={[s.row, { alignItems: 'flex-end' }]}>
            <View style={{ flex: 1 }}><Field label={t('coupon')} value={coupon} onChangeText={setCoupon} autoCapitalize="characters" /></View>
            <Button title={t('apply')} variant="ghost" onPress={() => setAppliedCoupon(coupon.trim().toUpperCase())} style={{ marginBottom: 12 }} />
          </View>
        </View>

        <View style={s.card}>
          {quoteError && <Text style={{ color: colors.err, marginBottom: 8 }}>{quoteError}</Text>}
          {quote && (
            <>
              <Row l={t('subtotal')} r={kz(quote.subtotal)} />
              {quote.discount > 0 && <Row l={`${t('discount')} (${appliedCoupon})`} r={`−${kz(quote.discount)}`} />}
              {fulfilment !== 'PICKUP' && <Row l={t('delivery')} r={kz(quote.deliveryFee)} />}
              {quote.giftWrapFee > 0 && <Row l={t('giftWrap')} r={kz(quote.giftWrapFee)} />}
              <View style={[s.between, { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: colors.line }]}>
                <Text style={{ fontWeight: '800', fontSize: 18 }}>{t('total')}</Text>
                <Text style={{ fontWeight: '800', fontSize: 18, color: colors.brand }}>{kz(quote.total)}</Text>
              </View>
            </>
          )}
        </View>
        {error && <Text style={{ color: colors.err }}>{error}</Text>}
        <Button title={quote ? `${t('placeOrder')} · ${kz(quote.total)}` : t('placeOrder')} onPress={place} loading={busy} disabled={!quote} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const Row = ({ l, r }: { l: string; r: string }) => (
  <View style={[s.between, { marginBottom: 4 }]}><Text style={s.muted}>{l}</Text><Text style={{ color: colors.ink }}>{r}</Text></View>
);
