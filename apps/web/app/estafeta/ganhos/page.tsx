'use client';
import { Loading, Stat } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { dateTime, kz } from '@/lib/format';

export default function CourierEarnings() {
  const e = useApi<any>('/courier/earnings');
  const list = useApi<any[]>('/courier/deliveries');
  const done = (list.data ?? []).filter((d) => d.deliveredAt);
  return (
    <>
      <h1>Ganhos</h1>
      <Loading loading={e.loading} error={e.error} />
      {e.data && (
        <div className="grid k4" style={{ marginBottom: 20 }}>
          <Stat icon="zap" label="Hoje" value={kz(e.data.today.earnings)} hint={`${e.data.today.deliveries} entregas`} />
          <Stat icon="chart" label="Este mês" value={kz(e.data.month.earnings)} hint={`${e.data.month.deliveries} entregas`} />
          <Stat icon="heart" label="Desde o início" value={kz(e.data.allTime.earnings)} hint={`${e.data.allTime.deliveries} entregas`} />
        </div>
      )}
      <p className="small muted">Os pagamentos aos estafetas são feitos pela EntreLaços. O dinheiro recebido em numerário entrega-se à equipa EntreLaços no fim do dia.</p>
      {done.length > 0 && (
        <table>
          <thead><tr><th>Encomenda</th><th>Entregue</th><th>Loja</th><th>Zona</th><th>Ganho</th></tr></thead>
          <tbody>
            {done.map((d) => (
              <tr key={d.id}><td>{d.order.number}</td><td className="small">{dateTime(d.deliveredAt)}</td><td>{d.order.store.name}</td><td className="small">{d.order.deliveryMunicipality}</td><td>{kz(d.courierPay)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
