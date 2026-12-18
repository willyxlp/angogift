'use client';
import { useState } from 'react';
import { Loading, Stat, Tabs } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { kz } from '@/lib/format';

export default function AdminOverview() {
  const [days, setDays] = useState<'1' | '7' | '30' | '90'>('30');
  const m = useApi<any>(`/admin/metrics?days=${days}`);
  const settlements = useApi<any[]>('/admin/settlements');
  const areas = Object.entries((m.data?.ordersByArea ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...areas.map(([, n]) => n));
  return (
    <>
      <div className="page-kicker">Painel EntreLaços</div>
      <h1>Visão geral</h1>
      <Tabs value={days} onChange={setDays} options={[['1', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']]} />
      <Loading loading={m.loading} error={m.error} />
      {m.data && (
        <>
          <div className="grid k4" style={{ marginBottom: 20 }}>
            <Stat icon="gift" label="Encomendas pagas" value={m.data.totalOrders} hint={`${m.data.deliveredOrders} entregues`} />
            <Stat icon="chart" label="GMV (entregues)" value={kz(m.data.gmv)} />
            <Stat icon="wallet" label="Receita da plataforma" value={kz(m.data.platformRevenue)} hint={`Comissões ${kz(m.data.commission)} · Entregas ${kz(m.data.platformDeliveryRevenue)}`} />
            <Stat icon="card" label="Valor médio" value={kz(m.data.averageOrderValue)} />
            <Stat icon="users" label="Clientes ativos" value={m.data.activeCustomers} hint={`${m.data.repeatPurchaseRate}% repetem · ${m.data.totalCustomers} registados`} />
            <Stat icon="store" label="Lojas ativas" value={m.data.activeStores} hint={m.data.pendingStores ? `${m.data.pendingStores} a aguardar aprovação` : undefined} />
            <Stat icon="truck" label="Taxa de entrega" value={`${m.data.deliveryCompletionRate}%`} />
            <Stat icon="clock" label="Cancelamentos" value={`${m.data.cancellationRate}%`} />
            <Stat icon="shield" label="Pagamentos com sucesso" value={`${m.data.paymentSuccessRate}%`} hint={`${m.data.paymentFailureRate}% falharam`} />
          </div>
          <div className="grid k2">
            <div className="card">
              <h2>Encomendas por zona</h2>
              {areas.length === 0 && <div className="muted small">Sem dados.</div>}
              {areas.map(([a, n]) => (
                <div key={a} className="row small" style={{ flexWrap: 'nowrap', marginBottom: 10 }}>
                  <span style={{ width: 120, fontWeight: 600 }}>{a}</span><div style={{ flex: 1, background: 'var(--blush)', borderRadius: 999 }}><div className="bar" style={{ width: `${(n / max) * 100}%` }} /></div><span style={{ width: 30, textAlign: 'right' }}>{n}</span>
                </div>
              ))}
            </div>
            <div className="card">
              <h2>Liquidações por loja</h2>
              <table>
                <thead><tr><th>Loja</th><th>Entregues</th><th>Comissão</th><th>A pagar à loja</th></tr></thead>
                <tbody>
                  {settlements.data?.map((s) => <tr key={s.store?.id}><td>{s.store?.name}</td><td>{s.orders}</td><td>{kz(s.commission)}</td><td>{kz(s.storeEarnings)}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
