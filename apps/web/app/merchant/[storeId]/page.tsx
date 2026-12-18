'use client';
import { nextStatuses, OrderStatus, FulfilmentType } from '@angogift/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { MapView } from '@/components/shop/Map';
import { Loading, Modal, OrderBadge, PayBadge, Tabs } from '@/components/ui';
import { useStore } from '@/components/merchant/store-context';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, fulfilmentPt, kz, methodPt, statusPt } from '@/lib/format';
import { Icon } from '@/components/icons';

type Tab = 'new' | 'active' | 'done' | 'all';
const GROUPS: Record<Tab, string[] | null> = {
  new: ['CONFIRMED'],
  active: ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'AWAITING_COURIER', 'PICKED_UP', 'OUT_FOR_DELIVERY'],
  done: ['DELIVERED', 'CANCELLED', 'REJECTED', 'DISPUTED'],
  all: null,
};

export default function OrdersPage() {
  return <Suspense><Orders /></Suspense>;
}

function Orders() {
  const { store } = useStore();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>('new');
  // Polls every 15s so new orders show up without a refresh.
  const orders = useApi<any[]>(`/merchant/stores/${store.id}/orders`, 15_000);
  const [openId, setOpenId] = useState<string | null>(params.get('encomenda'));
  useEffect(() => { const id = params.get('encomenda'); if (id) setOpenId(id); }, [params]);
  const list = (orders.data ?? []).filter((o) => !GROUPS[tab] || GROUPS[tab]!.includes(o.status));
  const newCount = (orders.data ?? []).filter((o) => o.status === 'CONFIRMED').length;
  const open = orders.data?.find((o) => o.id === openId);

  return (
    <>
      <h1>Encomendas</h1>
      <Tabs value={tab} onChange={setTab} options={[['new', `Novas (${newCount})`], ['active', 'Em curso'], ['done', 'Concluídas'], ['all', 'Todas']]} />
      <Loading loading={orders.loading && !orders.data} error={orders.error} />
      {orders.data && list.length === 0 && <div className="card empty">Sem encomendas aqui.</div>}
      {list.length > 0 && (
        <table>
          <thead><tr><th>Nº</th><th>Recebida</th><th>Artigos</th><th>Entrega</th><th>Total</th><th>Estado</th></tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id} className="click" onClick={() => setOpenId(o.id)}>
                <td><b>{o.number}</b>{o.isGift && <div className="small brand-c">Presente</div>}</td>
                <td className="small">{dateTime(o.createdAt)}{o.scheduledFor && <div>Para: {dateTime(o.scheduledFor)}</div>}</td>
                <td className="small">{o.items.map((i: any) => `${i.quantity}× ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}</td>
                <td className="small">{fulfilmentPt[o.fulfilment]}{o.deliveryMunicipality && <div className="muted">{o.deliveryMunicipality}</div>}</td>
                <td>{kz(o.total)}</td>
                <td><OrderBadge s={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open && <OrderModal order={open} storeId={store.id} onClose={() => setOpenId(null)} onChanged={orders.reload} />}
    </>
  );
}

function OrderModal({ order, storeId, onClose, onChanged }: { order: any; storeId: string; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const actions = nextStatuses(order.status as OrderStatus, 'STORE', order.fulfilment as FulfilmentType);

  async function move(to: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/merchant/stores/${storeId}/orders/${order.id}/transition`, { body: { to, note: note || undefined, code: code || undefined } });
      onChanged();
      setNote('');
      setCode('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Encomenda ${order.number}`} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}><OrderBadge s={order.status} /><span className="muted small">{fulfilmentPt[order.fulfilment]}</span></div>
      {error && <div className="alert">{error}</div>}
      <div className="stack">
        <div>
          <h3>Artigos</h3>
          {order.items.map((i: any) => (
            <div key={i.id} className="row between small">
              <span>{i.quantity}× {i.name}{i.variantName && ` (${i.variantName})`}{i.personalization && <em> — “{i.personalization}”</em>}</span>
              <span>{kz(i.unitPrice * i.quantity)}</span>
            </div>
          ))}
          {order.giftWrap && <div className="small">Com embrulho de presente</div>}
        </div>
        {order.isGift && (
          <div className="card" style={{ background: '#fbe8ef', border: 0 }}>
            <h3>Presente</h3>
            {order.giftMessage && <p style={{ margin: 0 }}>“{order.giftMessage}”</p>}
            {order.hideSender && <div className="small muted">O remetente pediu para não ser identificado ao destinatário.</div>}
          </div>
        )}
        {order.fulfilment !== 'PICKUP' && (
          <div>
            <h3>Entrega</h3>
            <div className="small">{order.recipientName ?? order.customer.name} · {order.recipientPhone ?? order.customer.phone}</div>
            <div className="small">{order.deliveryAddress}, {order.deliveryMunicipality}</div>
            {order.deliveryReference && <div className="small muted">Referência: {order.deliveryReference}</div>}
            {order.windowLabel && <div className="small">Janela: {order.windowLabel}</div>}
            {order.delivery?.courier && <div className="small">Estafeta: {order.delivery.courier.name} ({order.delivery.courier.phone})</div>}
            {order.deliveryLat != null && order.deliveryLng != null && <div style={{ marginTop: 8 }}><MapView lat={order.deliveryLat} lng={order.deliveryLng} height={180} /></div>}
          </div>
        )}
        <OrderChat storeId={storeId} orderId={order.id} />
        {order.notes && <div className="small"><b>Notas do cliente:</b> {order.notes}</div>}
        <div className="small">
          <div className="row between"><span>Subtotal</span><span>{kz(order.subtotal)}</span></div>
          {order.discount > 0 && <div className="row between"><span>Desconto</span><span>−{kz(order.discount)}</span></div>}
          <div className="row between"><span>Entrega</span><span>{kz(order.deliveryFee)}</span></div>
          {order.giftWrapFee > 0 && <div className="row between"><span>Embrulho</span><span>{kz(order.giftWrapFee)}</span></div>}
          <div className="row between"><b>Total pago pelo cliente</b><b>{kz(order.total)}</b></div>
          <div className="row between muted"><span>Comissão EntreLaços</span><span>−{kz(order.commission)}</span></div>
          <div className="row between"><b>Os seus ganhos</b><b>{kz(order.storeEarnings)}</b></div>
          <div className="row" style={{ marginTop: 6 }}>
            {order.payments.map((p: any, i: number) => <span key={i} className="row small">{methodPt[p.method]} <PayBadge s={p.status} /></span>)}
          </div>
        </div>
        {actions.length > 0 && (
          <div className="card">
            <h3>Próximo passo</h3>
            {actions.includes('DELIVERED' as OrderStatus) && (
              <div className="field"><label>Código de entrega (o cliente mostra-o)</label><input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={4} /></div>
            )}
            {actions.includes('REJECTED' as OrderStatus) && (
              <div className="field"><label>Motivo (obrigatório para recusar)</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: produto esgotado" /></div>
            )}
            <div className="row">
              {actions.map((to) => (
                <button key={to} disabled={busy} className={`btn ${to === 'REJECTED' ? 'danger' : ''}`} onClick={() => move(to)}>
                  {to === 'ACCEPTED' ? 'Aceitar' : to === 'REJECTED' ? 'Recusar' : `→ ${statusPt(to)}`}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <h3>Histórico</h3>
          {order.events.map((e: any) => (
            <div key={e.id} className="small row between"><span>{statusPt(e.to)}{e.note && <span className="muted"> — {e.note}</span>}</span><span className="muted">{dateTime(e.createdAt)}</span></div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

/** Message the customer about this order, inside EntreLaços. */
function OrderChat({ storeId, orderId }: { storeId: string; orderId: string }) {
  const router = useRouter();
  const thread = useApi<{ id: string | null }>(`/merchant/stores/${storeId}/chats/for-order/${orderId}`);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inbox = `/merchant/${storeId}/mensagens`;
  if (!thread.data) return null;
  if (thread.data.id) {
    return <div><Link className="btn ghost sm" href={`${inbox}?c=${thread.data.id}&encomenda=${orderId}`}><Icon name="chat" size={16} /> Abrir conversa com o cliente</Link></div>;
  }
  async function start() {
    setBusy(true);
    setError(null);
    try {
      const c = await api<{ id: string }>(`/merchant/stores/${storeId}/chats`, { body: { orderId, body: body.trim() } });
      router.push(`${inbox}?c=${c.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div>
      <h3>Mensagem ao cliente</h3>
      {error && <div className="alert">{error}</div>}
      <div className="row nowrap">
        <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Ex.: Temos rosas brancas, pode ser?" aria-label="Mensagem ao cliente" style={{ flex: 1 }} />
        <button className="btn sm" disabled={busy || !body.trim()} onClick={start}>Enviar</button>
      </div>
    </div>
  );
}
