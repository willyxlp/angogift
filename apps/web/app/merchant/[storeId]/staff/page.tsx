'use client';
import { FormEvent, useState } from 'react';
import { Loading } from '@/components/ui';
import { useStore } from '@/components/merchant/store-context';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';

const ROLES: Record<string, string> = {
  OWNER: 'Proprietário — controlo total',
  MANAGER: 'Gestor — encomendas, produtos e stock',
  EMPLOYEE: 'Funcionário — preparar encomendas e stock',
  FINANCE: 'Financeiro — vendas, comissões e relatórios',
};

export default function StaffPage() {
  const { store } = useStore();
  const staff = useApi<any[]>(`/merchant/stores/${store.id}/staff`);
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('EMPLOYEE');
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/merchant/stores/${store.id}/staff`, { body: { phone, role } });
      setPhone('');
      setError(null);
      staff.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  async function remove(id: string) {
    try {
      await api(`/merchant/stores/${store.id}/staff/${id}`, { method: 'DELETE' });
      staff.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <h1>Equipa</h1>
      {error && <div className="alert">{error}</div>}
      <Loading loading={staff.loading} error={staff.error} />
      <table style={{ marginBottom: 24 }}>
        <thead><tr><th>Nome</th><th>Telefone</th><th>Perfil</th><th></th></tr></thead>
        <tbody>
          {staff.data?.map((m) => (
            <tr key={m.id}><td>{m.user.name}</td><td>{m.user.phone}</td><td className="small">{ROLES[m.role]}</td><td><button className="btn ghost sm" onClick={() => remove(m.id)}>Remover</button></td></tr>
          ))}
        </tbody>
      </table>
      <form className="card" style={{ maxWidth: 520 }} onSubmit={add}>
        <h2>Adicionar membro</h2>
        <p className="small muted">A pessoa precisa de ter conta EntreLaços com este telefone.</p>
        <div className="field"><label>Telefone</label><input required value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div className="field"><label>Perfil</label><select value={role} onChange={(e) => setRole(e.target.value)}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <button className="btn">Adicionar</button>
      </form>
    </>
  );
}
