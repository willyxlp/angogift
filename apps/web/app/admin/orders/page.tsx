'use client';
import { nextStatuses, OrderStatus, FulfilmentType } from '@angogift/shared';
import { useState } from 'react';
import { MapView } from '@/components/shop/Map';
import { Loading, Modal, OrderBadge, PayBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, fulfilmentPt, kz, methodPt, statusPt } from '@/lib/format';
import { Icon } from '@/components/icons';

export default function AdminOrders() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const params = new URLSearchParams({ ...(q && { q }), ...(status && { status }) }).toString();
  const orders = useApi<any[]>(`/admin/orders${params ? `?${params}` : ''}`, 20_000);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <h1>Encomendas</h1>
      <div className="row" style={{ marginBottom: 14, flexWrap: 'nowrap' }}>
        <input placeholder="Nº, loja, cliente ou telefone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ width: 240 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os estados</option>
          {Object.keys(OrderStatus).map((s) => <option key={s} value={s}>{statusPt(s)}</option>)}
        </select>
      </div>
      <Loading loading={orders.loading && !orders.data} error={orders.error} />
      {orders.data && (
        <table>
          <thead><tr><th>Nº</th><th>Data</th><th>Loja</th><th>Cliente</th><th>Entrega</th><th>Total</th><th>Pagamento</th><th>Estado</th></tr></thead>
          <tbody>
            {orders.data.map((o) => (
              <tr key={o.id} className="click" onClick={() => setOpenId(o.id)}>
                <td><b>{o.number}</b></td>
                <td className="small">{dateTime(o.createdAt)}</td>
                <td className="small">{o.store.name}</td>
                <td className="small">{o.customer.name}<div className="muted">{o.customer.phone}</div></td>
                <td className="small">{fulfilmentPt[o.fulfilment]}{o.delivery?.courier && <div className="row" style={{ gap: 6 }}><Icon name="bike" size={14} />{o.delivery.courier.name}</div>}{o.fulfilment === 'PLATFORM_DELIVERY' && !o.delivery?.courier && !['DELIVERED', 'CANCELLED', 'REJECTED', 'AWAITING_PAYMENT'].includes(o.status) && <div className="badge warn">Sem estafeta</div>}</td>
                <td>{kz(o.total)}</td>
                <td>{o.payments[0] && <PayBadge s={o.payments[0].status} />}</td>
                <td><OrderBadge s={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {openId && <AdminOrderModal id={openId} onClose={() => setOpenId(null)} onChanged={orders.reload} />}
    </>
  );
}

function AdminOrderModal({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const o = useApi<any>(`/admin/orders/${id}`);
  const couriers = useApi<any[]>('/admin/couriers');
  const [courierId, setCourierId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      setError(null);
      o.reload();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const order = o.data;
  const actions = order ? nextStatuses(order.status as OrderStatus, 'ADMIN', order.fulfilment as FulfilmentType) : [];
  return (
    <Modal title={order ? `Encomenda ${order.number}` : 'Encomenda'} onClose={onClose}>
      <Loading loading={o.loading} error={o.error} />
      {error && <div className="alert">{error}</div>}
      {order && (
        <div className="stack">
          <div className="row"><OrderBadge s={order.status} /><span className="small muted">{order.store.name} · {fulfilmentPt[order.fulfilment]}</span></div>
          <div className="small">
            {order.items.map((i: any) => <div key={i.id}>{i.quantity}× {i.name}{i.variantName && ` (${i.variantName})`} — {kz(i.unitPrice * i.quantity)}</div>)}
            <div className="row between" style={{ marginTop: 6 }}><b>Total</b><b>{kz(order.total)}</b></div>
            <div className="row between muted"><span>Comissão ({order.commissionBps / 100}%)</span><span>{kz(order.commission)}</span></div>
          </div>
          {order.deliveryAddress && <div className="small">{order.deliveryAddress}, {order.deliveryMunicipality}{order.recipientName && ` · Para ${order.recipientName} (${order.recipientPhone})`}</div>}
          {order.deliveryLat != null && order.deliveryLng != null && <MapView lat={order.deliveryLat} lng={order.deliveryLng} height={180} />}
          <div>
            <h3>Pagamentos</h3>
            {order.payments.map((p: any) => (
              <div key={p.id} className="row small between">
                <span>{methodPt[p.method]} · {kz(p.amount)} · <code>{p.providerReference}</code></span>
                <span className="row"><PayBadge s={p.status} />{p.status === 'PENDING' && <button className="btn ghost sm" onClick={() => run(() => api(`/admin/payments/${p.id}/refresh`, { method: 'POST' }))}>Verificar</button>}</span>
              </div>
            ))}
          </div>
          {order.fulfilment === 'PLATFORM_DELIVERY' && !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status) && (
            <div className="card">
              <h3>Estafeta {order.delivery?.courier && <span className="muted">— atual: {order.delivery.courier.name}</span>}</h3>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <select value={courierId} onChange={(e) => setCourierId(e.target.value)}>
                  <option value="">Escolher estafeta…</option>
                  {couriers.data?.filter((c) => c.courierProfile?.isVerified).map((c) => <option key={c.id} value={c.id}>{c.name} {c.courierProfile?.isOnline ? '· disponível' : '· indisponível'} ({c._count.courierDeliveries} ativas)</option>)}
                </select>
                <button className="btn" disabled={!courierId} onClick={() => run(() => api(`/admin/orders/${id}/assign`, { body: { courierId } }))}>Atribuir</button>
              </div>
            </div>
          )}
          {actions.length > 0 && (
            <div className="card">
              <h3>Intervenção</h3>
              <div className="field"><input placeholder="Nota (fica no registo)" value={note} onChange={(e) => setNote(e.target.value)} /></div>
              <div className="row">
                {actions.map((to) => <button key={to} className={`btn sm ${['CANCELLED', 'REJECTED', 'DISPUTED'].includes(to) ? 'danger' : 'ghost'}`} onClick={() => run(() => api(`/admin/orders/${id}/transition`, { body: { to, note: note || undefined } }))}>{statusPt(to)}</button>)}
              </div>
            </div>
          )}
          <div>
            <h3>Registo</h3>
            {order.events.map((e: any) => <div key={e.id} className="small row between"><span>{statusPt(e.to)} <span className="muted">({e.actorType}{e.note && ` — ${e.note}`})</span></span><span className="muted">{dateTime(e.createdAt)}</span></div>)}
          </div>
        </div>
      )}
    </Modal>
  );
}
