import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Badge, Button, orderTone, s, StateView } from '../../components/ui';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

const DELIVERY_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'AWAITING_COURIER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const STORE_DELIVERY_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const PICKUP_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED'];
const SANDBOX = process.env.EXPO_PUBLIC_SANDBOX_PAYMENTS !== 'false';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, kz, orderStatus, payStatus } = useT();
  const o = useApi(`/orders/${id}`);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const order = o.data;

  // Live-ish tracking: refresh every 20s while the order is in progress.
  useEffect(() => {
    if (!order || ['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status)) return;
    const timer = setInterval(o.reload, 20_000);
    return () => clearInterval(timer);
  }, [order?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const payment = order?.payments[0];
  const steps = order?.fulfilment === 'PICKUP' ? PICKUP_STEPS : order?.fulfilment === 'STORE_DELIVERY' ? STORE_DELIVERY_STEPS : DELIVERY_STEPS;
  const reached = new Set(order?.events.map((e: any) => e.to));
  const terminalBad = order && ['CANCELLED', 'REJECTED', 'DISPUTED'].includes(order.status);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg(null);
    try { await fn(); } catch (e) { setMsg((e as Error).message); }
    await o.reload();
    setBusy(false);
  }

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: order ? `${t('orderNumber')} ${order.number}` : '' }} />
      <StateView loading={o.loading && !order} error={!order ? o.error : null} onRetry={o.reload}>
        {order && (
          <ScrollView contentContainerStyle={[s.pad, { gap: 14, paddingBottom: 40 }]} refreshControl={<RefreshControl refreshing={o.loading} onRefresh={o.reload} />}>
            <View style={s.card}>
              <View style={s.between}>
                <Text style={s.h2}>{order.store.name}</Text>
                <Badge text={orderStatus(order.status)} tone={orderTone(order.status)} />
              </View>
              {order.rejectReason && <Text style={{ color: colors.err, marginTop: 6 }}>{order.rejectReason}</Text>}
            </View>

            {order.status === 'AWAITING_PAYMENT' && (
              <View style={[s.card, { borderColor: colors.gold, gap: 10 }]}>
                <Text style={s.h2}>💳 {t('waitingPayment')}</Text>
                {payment?.status === 'PENDING' && payment.method === 'MULTICAIXA_EXPRESS' && (
                  <>
                    <Text style={{ color: colors.ink }}>Abra a app Multicaixa Express e aprove o pagamento de <Text style={{ fontWeight: '800' }}>{kz(order.total)}</Text>.</Text>
                    <Button title={t('approveOnPhone')} loading={busy} onPress={() => act(() => api(`/payments/${payment.id}/refresh`, { method: 'POST' }))} />
                    {SANDBOX && (
                      <View style={[s.row, { flexWrap: 'wrap' }]}>
                        <Button title={t('sandboxApprove')} variant="ghost" onPress={() => act(() => api(`/payments/sandbox/${payment.providerReference}/simulate`, { body: { status: 'CONFIRMED' } }))} />
                        <Button title={t('sandboxFail')} variant="ghost" onPress={() => act(() => api(`/payments/sandbox/${payment.providerReference}/simulate`, { body: { status: 'FAILED' } }))} />
                      </View>
                    )}
                  </>
                )}
                {(!payment || payment.status !== 'PENDING') && (
                  <>
                    {payment && <Text style={{ color: colors.err }}>{payStatus(payment.status)}</Text>}
                    <Button title={t('payAgain')} loading={busy} onPress={() => act(() => api(`/orders/${order.id}/pay`, { body: { method: 'MULTICAIXA_EXPRESS', phone: payment?.phone ?? undefined } }))} />
                  </>
                )}
                <Button title={t('cancelOrder')} variant="ghost" onPress={() => act(() => api(`/orders/${order.id}/cancel`, { method: 'POST' }))} />
              </View>
            )}
            {msg && <Text style={{ color: colors.err }}>{msg}</Text>}

            {!['AWAITING_PAYMENT', 'CANCELLED', 'REJECTED', 'DELIVERED'].includes(order.status) && (
              <View style={[s.card, { alignItems: 'center', backgroundColor: colors.brandSoft, borderWidth: 0 }]}>
                <Text style={s.label}>{t('deliveryCode')}</Text>
                <Text style={{ fontSize: 40, fontWeight: '800', letterSpacing: 10, color: colors.brand }}>{order.deliveryCode}</Text>
                <Text style={[s.muted, { textAlign: 'center', fontSize: 13 }]}>{t('deliveryCodeHint')}</Text>
              </View>
            )}

            {!terminalBad && order.status !== 'AWAITING_PAYMENT' && (
              <View style={s.card}>
                <Text style={[s.h2, { marginBottom: 10 }]}>{t('tracking')}</Text>
                {steps.map((st, i) => {
                  const done = reached.has(st);
                  const ev = order.events.find((e: any) => e.to === st);
                  return (
                    <View key={st} style={[s.row, { alignItems: 'flex-start' }]}>
                      <View style={{ alignItems: 'center' }}>
                        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={done ? colors.ok : colors.line} />
                        {i < steps.length - 1 && <View style={{ width: 2, height: 22, backgroundColor: done ? colors.ok : colors.line }} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: done ? '700' : '400', color: done ? colors.ink : colors.muted }}>{orderStatus(st)}</Text>
                        {ev && <Text style={[s.muted, { fontSize: 12 }]}>{new Date(ev.createdAt).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}</Text>}
                      </View>
                    </View>
                  );
                })}
                {order.delivery?.courier && (
                  <View style={[s.between, { marginTop: 10 }]}>
                    <Text style={{ color: colors.ink }}>🛵 {order.delivery.courier.name}</Text>
                    <Button title="Ligar" variant="ghost" onPress={() => Linking.openURL(`tel:${order.delivery.courier.phone}`)} />
                  </View>
                )}
              </View>
            )}

            <View style={s.card}>
              {order.items.map((i: any) => (
                <View key={i.id} style={[s.between, { marginBottom: 4 }]}>
                  <Text style={{ flex: 1, color: colors.ink }}>{i.quantity}× {i.name}{i.variantName ? ` (${i.variantName})` : ''}</Text>
                  <Text>{kz(i.unitPrice * i.quantity)}</Text>
                </View>
              ))}
              {order.discount > 0 && <View style={s.between}><Text style={s.muted}>{t('discount')}</Text><Text>−{kz(order.discount)}</Text></View>}
              {order.deliveryFee > 0 && <View style={s.between}><Text style={s.muted}>{t('delivery')}</Text><Text>{kz(order.deliveryFee)}</Text></View>}
              {order.giftWrapFee > 0 && <View style={s.between}><Text style={s.muted}>{t('giftWrap')}</Text><Text>{kz(order.giftWrapFee)}</Text></View>}
              <View style={[s.between, { marginTop: 6 }]}><Text style={{ fontWeight: '800' }}>{t('total')}</Text><Text style={{ fontWeight: '800' }}>{kz(order.total)}</Text></View>
              {payment && <Text style={[s.muted, { marginTop: 6 }]}>{payment.method === 'MULTICAIXA_EXPRESS' ? t('mcx') : t('cod')} · {payStatus(payment.status)}</Text>}
            </View>

            {order.isGift && (
              <View style={s.card}>
                <Text style={s.h2}>🎁 {order.recipientName}</Text>
                {order.giftMessage && <Text style={{ fontStyle: 'italic', marginTop: 6, color: colors.ink }}>“{order.giftMessage}”</Text>}
              </View>
            )}
            {order.fulfilment === 'PICKUP' && (
              <View style={s.card}><Text style={s.h2}>🏪 {t('pickup')}</Text><Text style={{ color: colors.ink }}>{order.store.address}</Text><Text style={s.muted}>{order.store.phone}</Text></View>
            )}
          </ScrollView>
        )}
      </StateView>
    </View>
  );
}
