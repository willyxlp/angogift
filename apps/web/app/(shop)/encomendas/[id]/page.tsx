'use client';
import { Confetti } from '@/components/brand';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { OrderBadge } from '@/components/ui';
import { MapView } from '@/components/shop/Map';
import { Field, State } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

const DELIVERY_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'AWAITING_COURIER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const STORE_DELIVERY_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const PICKUP_STEPS = ['CONFIRMED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED'];
const DONE = ['DELIVERED', 'CANCELLED', 'REJECTED'];

function OrderView() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get('novo') === '1';
  const { t, kz, orderStatus, payStatus, date } = useT();
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => { if (ready && !user) router.replace(`/login?next=/encomendas/${id}`); }, [ready, user, router, id]);
  const o = useApi(user ? `/orders/${id}` : null);
  const config = useApi<{ sandboxPayments: boolean }>('/config');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [disputing, setDisputing] = useState(false);
  const [disputeNote, setDisputeNote] = useState('');
  const order = o.data;

  // Live-ish tracking: refresh every 15s while the order is moving.
  useEffect(() => {
    if (!order || DONE.includes(order.status)) return;
    const timer = setInterval(o.reload, 15_000);
    return () => clearInterval(timer);
  }, [order?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg(null);
    try { await fn(); } catch (e) { setMsg((e as Error).message); }
    await o.reload();
    setBusy(false);
  }

  const payment = order?.payments?.[0];
  const steps = order?.fulfilment === 'PICKUP' ? PICKUP_STEPS : order?.fulfilment === 'STORE_DELIVERY' ? STORE_DELIVERY_STEPS : DELIVERY_STEPS;
  const reached = new Set(order?.events?.map((e: any) => e.to));
  const bad = order && ['CANCELLED', 'REJECTED', 'DISPUTED'].includes(order.status);

  return (
    <State loading={!order && (o.loading || !ready)} error={!order ? o.error : null} onRetry={o.reload}>
      {order && (
        <>
          <nav className="crumbs small"><Link href="/encomendas">{t('myOrders')}</Link> / #{order.number}</nav>
          {isNew && order.status !== 'AWAITING_PAYMENT' && <><Confetti /><div className="alert ok row" style={{ gap: 8 }}><Icon name="heart" size={18} />{t('orderPlaced')}</div></>}
          <div className="two-col">
            <div className="stack">
              <section className="card">
                <div className="row between">
                  <div>
                    <h1 style={{ margin: 0 }}>{t('orderNumber')} #{order.number}</h1>
                    <div className="small muted">{order.store.name} · {t('placedOn')} {date(order.createdAt)}</div>
                  </div>
                  <OrderBadge s={order.status} />
                </div>
                {order.rejectReason && <div className="alert" style={{ marginTop: 10 }}>{order.rejectReason}</div>}
              </section>

              {order.status === 'AWAITING_PAYMENT' && (
                <section className="card pay-box">
                  <h2>{t('waitingPayment')}</h2>
                  {payment?.status === 'PENDING' && payment.method === 'MULTICAIXA_EXPRESS' ? (
                    <>
                      <p>{t('mcx')}: <b>{payment.phone}</b>. Abra a app Multicaixa Express e aprove o pagamento de <b>{kz(order.total)}</b>.</p>
                      <div className="row">
                        <button className="btn" disabled={busy} onClick={() => act(() => api(`/payments/${payment.id}/refresh`, { method: 'POST' }))}>{t('approveOnPhone')}</button>
                      </div>
                      {config.data?.sandboxPayments && (
                        <div className="sandbox">
                          <div className="small muted">{t('sandboxNote')}</div>
                          <div className="row">
                            <button className="btn ghost sm" disabled={busy} onClick={() => act(() => api(`/payments/sandbox/${payment.providerReference}/simulate`, { body: { status: 'CONFIRMED' } }))}>{t('sandboxApprove')}</button>
                            <button className="btn ghost sm" disabled={busy} onClick={() => act(() => api(`/payments/sandbox/${payment.providerReference}/simulate`, { body: { status: 'FAILED' } }))}>{t('sandboxFail')}</button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {payment && <div className="alert">{payStatus(payment.status)}{payment.failureReason ? ` · ${payment.failureReason}` : ''}</div>}
                      <button className="btn" disabled={busy} onClick={() => act(() => api(`/orders/${order.id}/pay`, { body: { method: 'MULTICAIXA_EXPRESS', phone: payment?.phone ?? user?.phone } }))}>{t('payAgain')}</button>
                    </>
                  )}
                  <button className="btn ghost sm" style={{ marginTop: 10 }} disabled={busy} onClick={() => confirm(`${t('cancelOrder')}?`) && act(() => api(`/orders/${order.id}/cancel`, { method: 'POST' }))}>{t('cancelOrder')}</button>
                </section>
              )}
              {msg && <div className="alert">{msg}</div>}

              {!['AWAITING_PAYMENT', 'CANCELLED', 'REJECTED', 'DELIVERED'].includes(order.status) && order.deliveryCode && (
                <section className="card code-box">
                  <div className="small muted">{t('deliveryCode')}</div>
                  <div className="code">{order.deliveryCode}</div>
                  <div className="small muted">{t('deliveryCodeHint')}</div>
                </section>
              )}

              {!bad && order.status !== 'AWAITING_PAYMENT' && (
                <section className="card">
                  <h2>{t('tracking')}</h2>
                  <ol className="timeline">
                    {steps.map((st) => {
                      const ev = order.events.find((e: any) => e.to === st);
                      return (
                        <li key={st} className={reached.has(st) ? 'done' : ''}>
                          <b>{orderStatus(st)}</b>
                          {ev && <span className="small muted">{date(ev.createdAt)}</span>}
                        </li>
                      );
                    })}
                  </ol>
                  {order.delivery?.courier && (
                    <div className="row between" style={{ marginTop: 10 }}>
                      <span className="row" style={{ gap: 8 }}><Icon name="bike" size={18} />{order.delivery.courier.name}</span>
                      <a className="btn ghost sm" href={`tel:${order.delivery.courier.phone}`}><Icon name="phone" size={16} />{order.delivery.courier.phone}</a>
                    </div>
                  )}
                </section>
              )}

              {order.status === 'DELIVERED' && (
                <section className="card">
                  {!disputing ? (
                    <button className="btn ghost sm" onClick={() => setDisputing(true)}>{t('disputeOrder')}</button>
                  ) : (
                    <form onSubmit={(e) => { e.preventDefault(); act(() => api(`/orders/${order.id}/dispute`, { body: { note: disputeNote } })).then(() => setDisputing(false)); }}>
                      <Field label={t('disputeNote')}><textarea required value={disputeNote} onChange={(e) => setDisputeNote(e.target.value)} /></Field>
                      <button className="btn sm" disabled={busy}>{t('send')}</button>
                    </form>
                  )}
                </section>
              )}
            </div>

            <aside className="stack">
              <section className="card">
                {order.items.map((i: any) => (
                  <div key={i.id} className="row between nowrap" style={{ marginBottom: 6 }}>
                    <span>{i.quantity}× {i.name}{i.variantName ? ` (${i.variantName})` : ''}{i.personalization ? <span className="small muted"> · “{i.personalization}”</span> : null}</span>
                    <span className="nowrap">{kz(i.unitPrice * i.quantity)}</span>
                  </div>
                ))}
                <div className="totals">
                  {order.discount > 0 && <div className="row between"><span className="muted">{t('discount')}</span><span>−{kz(order.discount)}</span></div>}
                  {order.deliveryFee > 0 && <div className="row between"><span className="muted">{t('delivery')}</span><span>{kz(order.deliveryFee)}</span></div>}
                  {order.giftWrapFee > 0 && <div className="row between"><span className="muted">{t('giftWrap')}</span><span>{kz(order.giftWrapFee)}</span></div>}
                  <div className="row between total"><b>{t('total')}</b><b>{kz(order.total)}</b></div>
                </div>
                {payment && <div className="small muted" style={{ marginTop: 8 }}>{payment.method === 'MULTICAIXA_EXPRESS' ? t('mcx') : t('cod')} · {payStatus(payment.status)}</div>}
              </section>
              {order.isGift && (
                <section className="card">
                  <h3>{t('recipient')} {order.recipientName}</h3>
                  {order.recipientPhone && <div className="small muted">{order.recipientPhone}</div>}
                  {order.giftMessage && <p className="gift-msg">“{order.giftMessage}”</p>}
                </section>
              )}
              {order.fulfilment === 'PICKUP' ? (
                <section className="card"><h3>{t('pickup')}</h3><div>{order.store.address}</div></section>
              ) : order.deliveryAddress && (
                <section className="card"><h3>{t('address')}</h3><div>{order.deliveryAddress}</div><div className="small muted">{order.deliveryMunicipality}{order.deliveryReference ? ` · ${order.deliveryReference}` : ''}</div>
                  {order.windowLabel && <div className="small">{order.scheduledFor?.slice(0, 10)} · {order.windowLabel}</div>}
                  {order.deliveryLat != null && order.deliveryLng != null && <div style={{ marginTop: 10 }}><MapView lat={order.deliveryLat} lng={order.deliveryLng} height={180} /></div>}
                </section>
              )}
              <section className="card">
                <h3>{order.store.name}</h3>
                <p className="small muted" style={{ marginTop: 0 }}>{t('chatIntro')}</p>
                <Link className="btn ghost block" href={`/mensagens?loja=${order.store.id}&encomenda=${order.id}`}>{t('contactStore')}</Link>
              </section>
            </aside>
          </div>
        </>
      )}
    </State>
  );
}

export default function OrderPage() {
  return <Suspense><OrderView /></Suspense>;
}
