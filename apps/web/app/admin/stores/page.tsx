'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Loading, StoreBadge, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Icon } from '@/components/icons';

export default function AdminStores() {
  const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'SUSPENDED' | ''>('PENDING');
  const stores = useApi<any[]>(`/admin/stores${status ? `?status=${status}` : ''}`);
  const [error, setError] = useState<string | null>(null);

  async function update(id: string, body: object) {
    try {
      await api(`/admin/stores/${id}`, { method: 'PATCH', body });
      stores.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <h1>Lojas</h1>
      <Tabs value={status} onChange={setStatus} options={[['PENDING', 'Pedidos'], ['APPROVED', 'Aprovadas'], ['SUSPENDED', 'Suspensas'], ['', 'Todas']]} />
      {error && <div className="alert">{error}</div>}
      <Loading loading={stores.loading} error={stores.error} />
      {stores.data?.length === 0 && <div className="card empty">Nada aqui.</div>}
      {!!stores.data?.length && (
        <table>
          <thead><tr><th>Loja</th><th>Proprietário</th><th>Zona</th><th>Produtos / encomendas</th><th>Comissão</th><th>Estado</th><th>Ações</th></tr></thead>
          <tbody>
            {stores.data.map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b><div className="small muted">{s.description.slice(0, 80)}</div>{s.nif && <div className="small">NIF {s.nif}</div>}</td>
                <td className="small">{s.members[0]?.user.name}<div>{s.members[0]?.user.phone}</div></td>
                <td className="small">{s.municipality}</td>
                <td>{s._count.products} / {s._count.orders}</td>
                <td>
                  <select style={{ width: 90 }} value={s.commissionBps ?? ''} onChange={(e) => update(s.id, { status: s.status, commissionBps: e.target.value ? +e.target.value : undefined })}>
                    <option value="">Padrão</option>{[500, 800, 1000, 1200, 1500, 2000].map((b) => <option key={b} value={b}>{b / 100}%</option>)}
                  </select>
                </td>
                <td><StoreBadge s={s.status} />{s.isFeatured && <div className="small row" style={{ gap: 4 }}><Icon name="star" size={14} />Destaque</div>}</td>
                <td>
                  <div className="row">
                    {s.status !== 'APPROVED' && <button className="btn sm" onClick={() => update(s.id, { status: 'APPROVED' })}>Aprovar</button>}
                    {s.status === 'PENDING' && <button className="btn ghost sm" onClick={() => update(s.id, { status: 'REJECTED', note: prompt('Motivo?') ?? undefined })}>Recusar</button>}
                    {s.status === 'APPROVED' && <button className="btn ghost sm" onClick={() => update(s.id, { status: 'SUSPENDED', note: prompt('Motivo da suspensão?') ?? undefined })}>Suspender</button>}
                    {s.status === 'APPROVED' && <button className="btn ghost sm" onClick={() => update(s.id, { status: s.status, isFeatured: !s.isFeatured })}>{s.isFeatured ? 'Tirar destaque' : 'Destacar'}</button>}
                    <Link className="btn ghost sm" href={`/merchant/${s.id}`}>Abrir</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
