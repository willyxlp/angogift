'use client';
import { useState } from 'react';
import { MapView } from '@/components/shop/Map';
import { Loading, OrderBadge, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, kz } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

const DONE = ['DELIVERED', 'CANCELLED', 'REJECTED'];
const NEXT: Record<string, { to: string; label: string; hint: string }> = {
  AWAITING_COURIER: { to: 'PICKED_UP', label: 'Recolhi na loja', hint: 'Vá à loja, confirme os artigos e recolha a encomenda.' },
  PICKED_UP: { to: 'OUT_FOR_DELIVERY', label: 'Estou a caminho', hint: 'Avise que está a caminho. O cliente acompanha na app.' },
  OUT_FOR_DELIVERY: { to: 'DELIVERED', label: 'Entregue', hint: 'Peça o código de 4 dígitos a quem recebe.' },
};

/** Delivery operator's screen: today's jobs, one big next step each, and the way there. */
export default function CourierDeliveries() {
  const { user, refresh } = useSession();
  const list = useApi<any[]>('/courier/deliveries', 15_000);
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const [error, setError] = useState<string | null>(null);
  const profile = user?.courierProfile;
  const rows = (list.data ?? []).filter((d) => (tab === 'done') === DONE.includes(d.order.status));
  const activeCount = (list.data ?? []).filter((d) => !DONE.includes(d.order.status)).length;

  async function setOnline(isOnline: boolean) {
    setError(null);
    try { await api('/courier/availability', { method: 'PUT', body: { isOnline } }); await refresh(); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <>
      <div className="courier-hero">
        <div>
          <div className="page-kicker" style={{ color: '#ff9ec0' }}>Olá{user ? `, ${user.name.split(' ')[0]}` : ''}</div>
          <h1>Entregas</h1>
          {profile && <div className="small muted">{profile.vehicle}{profile.plate ? ` · ${profile.plate}` : ''} · {activeCount} em curso</div>}
        </div>
        {profile && (
          <button className={`online-switch${profile.isOnline ? ' on' : ''}`} onClick={() => setOnline(!profile.isOnline)} aria-pressed={profile.isOnline}>
            <i />{profile.isOnline ? 'Disponível' : 'Indisponível'}
          </button>
        )}
      </div>
      {profile && !profile.isVerified && <div className="alert">A sua conta ainda não foi verificada. A equipa EntreLaços entra em contacto.</div>}
      {profile && (
        <p className="small muted" style={{ marginTop: 0 }}>
          {profile.isOnline ? 'Está a receber novas entregas.' : 'Não recebe entregas novas enquanto estiver indisponível.'}
        </p>
      )}
      {error && <div className="alert">{error}</div>}
      <Tabs value={tab} onChange={setTab} options={[['active', `Em curso (${activeCount})`], ['done', 'Concluídas']]} />
      <Loading loading={list.loading && !list.data} error={list.error} />
      {list.data && rows.length === 0 && (
        <div className="card empty">{tab === 'active' ? 'Sem entregas atribuídas. Quando a EntreLaços lhe atribuir uma, aparece aqui.' : 'Ainda sem entregas concluídas.'}</div>
      )}
      <div className="stack">
        {rows.map((d) => <DeliveryCard key={d.id} d={d} onChanged={list.reload} />)}
      </div>
    </>
  );
}

function DeliveryCard({ d, onChanged }: { d: any; onChanged: () => void }) {
  const o = d.order;
  const next = NEXT[o.status];
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cash = o.payments.some((p: any) => p.method === 'CASH_ON_DELIVERY' && p.status !== 'CONFIRMED');
  const done = DONE.includes(o.status);
  const destination = [o.deliveryAddress, o.deliveryMunicipality].filter(Boolean).join(', ');

  async function move() {
    if (!next) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/courier/deliveries/${o.id}/transition`, { body: { to: next.to, ...(next.to === 'DELIVERED' && { code }) } });
      setCode('');
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card courier-card">
      <div className="row between">
        <div><b>{o.number}</b> <OrderBadge s={o.status} />{o.isGift && <span className="small brand-c"> · Presente</span>}</div>
        <div className="small muted">{o.windowLabel ? `${o.scheduledFor?.slice(0, 10)} · ${o.windowLabel}` : d.assignedAt && `Atribuída ${dateTime(d.assignedAt)}`}</div>
      </div>

      <div className="courier-legs">
        <div>
          <div className="small muted">1 · Recolher em</div>
          <b>{o.store.name}</b>
          <div className="small">{o.store.address}{o.store.municipality ? `, ${o.store.municipality}` : ''}</div>
          {!done && o.store.phone && <a className="small" href={`tel:${o.store.phone}`}><Icon name="phone" size={14} /> Ligar à loja</a>}
        </div>
        <div>
          <div className="small muted">2 · Entregar a</div>
          <b>{o.recipientName ?? o.customer?.name ?? '—'}</b>
          <div className="small">{destination || 'Morada oculta (entrega concluída)'}</div>
          {o.deliveryReference && <div className="small muted">Ref.: {o.deliveryReference}</div>}
          {!done && (o.recipientPhone ?? o.customer?.phone) && <a className="small" href={`tel:${o.recipientPhone ?? o.customer?.phone}`}><Icon name="phone" size={14} /> Ligar a quem recebe</a>}
        </div>
      </div>

      {!done && o.deliveryLat != null && o.deliveryLng != null && <MapView lat={o.deliveryLat} lng={o.deliveryLng} height={170} />}
      {!done && o.deliveryLat == null && destination && (
        <a className="small" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${destination}, Luanda, Angola`)}`}><Icon name="compass" size={14} /> Procurar a morada no mapa</a>
      )}

      <div className="small">
        {o.items.map((i: any) => `${i.quantity}× ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(' · ')}
        {o.giftWrap && ' · embrulhado'}
      </div>
      {o.notes && <div className="small"><b>Notas:</b> {o.notes}</div>}
      {o.hideSender && !done && <div className="small muted">Não revele quem enviou o presente.</div>}

      <div className="row between courier-money">
        {cash ? <span className="badge warn">Receber {kz(o.total)} em numerário</span> : <span className="badge ok">Pago</span>}
        <span className="small">Ganha <b>{kz(d.courierPay)}</b>{d.deliveredAt && ` · entregue ${dateTime(d.deliveredAt)}`}</span>
      </div>

      {error && <div className="alert">{error}</div>}
      {next ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="small muted">{next.hint}</div>
          {next.to === 'DELIVERED' && (
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor={`code-${o.id}`}>Código de entrega</label>
              <input id={`code-${o.id}`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={4} placeholder="0000" style={{ fontSize: 22, letterSpacing: 8, maxWidth: 160 }} />
            </div>
          )}
          <button className="btn lg block" disabled={busy || (next.to === 'DELIVERED' && code.length !== 4)} onClick={move}>{busy ? 'A guardar…' : next.label}</button>
        </div>
      ) : !done && <div className="small muted">⏳ A loja ainda está a preparar a encomenda.</div>}
    </section>
  );
}
