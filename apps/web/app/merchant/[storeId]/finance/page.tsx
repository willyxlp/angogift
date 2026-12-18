'use client';
import { useState } from 'react';
import { Loading, OrderBadge, Stat, Tabs } from '@/components/ui';
import { useStore } from '@/components/merchant/store-context';
import { useApi } from '@/lib/hooks';
import { dateTime, kz } from '@/lib/format';

export default function FinancePage() {
  const { store } = useStore();
  const [days, setDays] = useState<'1' | '7' | '30' | '90'>('30');
  const f = useApi<any>(`/merchant/stores/${store.id}/finance?days=${days}`);
  const max = Math.max(1, ...(f.data?.daily ?? []).map((d: any) => d.sales));

  function exportCsv() {
    const rows = [['Número', 'Data', 'Estado', 'Total', 'Comissão', 'Ganhos'], ...f.data.orders.map((o: any) => [o.number, o.createdAt, o.status, o.total, o.commission, o.storeEarnings])];
    const blob = new Blob([rows.map((r) => r.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `angogift-${store.slug}-${days}d.csv`;
    a.click();
  }

  return (
    <>
      <div className="row between"><h1>Vendas e ganhos</h1>{f.data && <button className="btn ghost" onClick={exportCsv}>Exportar CSV</button>}</div>
      <Tabs value={days} onChange={setDays} options={[['1', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']]} />
      <Loading loading={f.loading} error={f.error} />
      {f.data && (
        <>
          <div className="grid k4" style={{ marginBottom: 20 }}>
            <Stat label="Vendas concluídas" value={kz(f.data.grossSales)} hint={`${f.data.completedOrders} encomendas`} />
            <Stat label="Comissão EntreLaços" value={kz(f.data.commission)} />
            <Stat label="Ganhos finalizados" value={kz(f.data.finalizedEarnings)} />
            <Stat label="Ganhos estimados (em curso)" value={kz(f.data.estimatedEarnings)} />
            <Stat label="Canceladas / recusadas" value={f.data.cancelledOrders} />
          </div>
          {f.data.daily.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h2>Vendas por dia</h2>
              {f.data.daily.map((d: any) => (
                <div key={d.date} className="row small" style={{ flexWrap: 'nowrap', marginBottom: 4 }}>
                  <span style={{ width: 90 }}>{d.date}</span>
                  <div style={{ flex: 1 }}><div className="bar" style={{ width: `${(d.sales / max) * 100}%` }} /></div>
                  <span style={{ width: 110, textAlign: 'right' }}>{kz(d.sales)}</span>
                </div>
              ))}
            </div>
          )}
          <table>
            <thead><tr><th>Nº</th><th>Data</th><th>Estado</th><th>Total</th><th>Comissão</th><th>Ganhos</th></tr></thead>
            <tbody>
              {f.data.orders.slice().reverse().map((o: any) => (
                <tr key={o.number}><td>{o.number}</td><td className="small">{dateTime(o.createdAt)}</td><td><OrderBadge s={o.status} /></td><td>{kz(o.total)}</td><td>{kz(o.commission)}</td><td>{kz(o.storeEarnings)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
