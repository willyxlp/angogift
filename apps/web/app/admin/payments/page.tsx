'use client';
import { useState } from 'react';
import { Loading, OrderBadge, PayBadge, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, kz, methodPt } from '@/lib/format';

export default function AdminPayments() {
  const [status, setStatus] = useState<'' | 'PENDING' | 'CONFIRMED' | 'FAILED' | 'REFUNDED'>('');
  const payments = useApi<any[]>(`/admin/payments${status ? `?status=${status}` : ''}`);
  const issues = useApi<any>('/admin/payments/issues');
  return (
    <>
      <h1>Pagamentos</h1>
      {issues.data && (issues.data.flags.length > 0 || issues.data.badWebhooks.length > 0) && (
        <div className="card" style={{ marginBottom: 16, borderColor: '#f3c1c1' }}>
          <h2>⚠️ Precisa de atenção</h2>
          {issues.data.flags.map((f: any) => (
            <div key={f.id} className="small">{dateTime(f.createdAt)} — {f.action === 'payment.needs_refund' ? 'Pago depois de cancelado: reembolsar' : 'Valor recebido diferente do esperado'} (pagamento {f.entityId})</div>
          ))}
          {issues.data.badWebhooks.length > 0 && <div className="small">{issues.data.badWebhooks.length} notificação(ões) do fornecedor com assinatura inválida foram rejeitadas.</div>}
        </div>
      )}
      <Tabs value={status} onChange={setStatus} options={[['', 'Todos'], ['PENDING', 'Pendentes'], ['CONFIRMED', 'Confirmados'], ['FAILED', 'Falhados'], ['REFUNDED', 'Reembolsados']]} />
      <Loading loading={payments.loading} error={payments.error} />
      {payments.data && (
        <table>
          <thead><tr><th>Data</th><th>Encomenda</th><th>Método</th><th>Referência</th><th>Valor</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {payments.data.map((p) => (
              <tr key={p.id}>
                <td className="small">{dateTime(p.createdAt)}</td>
                <td className="small">{p.order.number} · {p.order.store.name}<div><OrderBadge s={p.order.status} /></div></td>
                <td className="small">{methodPt[p.method]}<div className="muted">{p.provider}</div></td>
                <td className="small"><code>{p.providerReference ?? '—'}</code><div className="muted">{p._count.webhookEvents} notificações</div></td>
                <td>{kz(p.amount)}</td>
                <td><PayBadge s={p.status} />{p.failureReason && <div className="small muted">{p.failureReason}</div>}</td>
                <td>{p.status === 'PENDING' && <button className="btn ghost sm" onClick={async () => { await api(`/admin/payments/${p.id}/refresh`, { method: 'POST' }); payments.reload(); }}>Verificar</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
