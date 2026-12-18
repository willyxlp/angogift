'use client';
import { useState } from 'react';
import { Loading, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime } from '@/lib/format';

export default function AdminUsers() {
  const [role, setRole] = useState<'' | 'CUSTOMER' | 'COURIER' | 'ADMIN'>('');
  const [q, setQ] = useState('');
  const params = new URLSearchParams({ ...(q && { q }), ...(role && { role }) }).toString();
  const users = useApi<any[]>(`/admin/users${params ? `?${params}` : ''}`);
  const [error, setError] = useState<string | null>(null);

  async function toggle(u: any) {
    try {
      await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { isSuspended: !u.isSuspended } });
      users.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <h1>Utilizadores</h1>
      <Tabs value={role} onChange={setRole} options={[['', 'Todos'], ['CUSTOMER', 'Clientes'], ['COURIER', 'Estafetas'], ['ADMIN', 'Administradores']]} />
      <input style={{ marginBottom: 14 }} placeholder="Nome, telefone ou email" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="alert">{error}</div>}
      <Loading loading={users.loading} error={users.error} />
      {users.data && (
        <table>
          <thead><tr><th>Nome</th><th>Telefone</th><th>Perfil</th><th>Encomendas</th><th>Registo</th><th></th></tr></thead>
          <tbody>
            {users.data.map((u) => (
              <tr key={u.id}>
                <td>{u.name}{u.isSuspended && <span className="badge err" style={{ marginLeft: 6 }}>Suspenso</span>}</td>
                <td className="small">{u.phone}</td>
                <td className="small">{u.role}{u.courierProfile && <div className="muted">{u.courierProfile.vehicle} {u.courierProfile.isVerified ? '· verificado' : ''}</div>}</td>
                <td>{u._count.orders}</td>
                <td className="small">{dateTime(u.createdAt)}</td>
                <td><button className="btn ghost sm" onClick={() => toggle(u)}>{u.isSuspended ? 'Reativar' : 'Suspender'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
