'use client';
import { FormEvent, useState } from 'react';
import { Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';

const VEHICLES = [['mota', 'Mota'], ['carro', 'Carro'], ['bicicleta', 'Bicicleta']];
const empty = { name: '', phone: '', vehicle: 'mota', plate: '', password: '' };

/** Delivery operators: add them, verify them, see who is online and how busy. */
export default function AdminCouriers() {
  const list = useApi<any[]>('/admin/couriers?all=1', 20_000);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const online = (list.data ?? []).filter((c) => c.courierProfile?.isOnline && !c.isSuspended).length;

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null); setOk(null);
    try {
      await api('/admin/couriers', { body: { ...form, plate: form.plate || undefined, password: form.password || undefined } });
      setOk(`${form.name} foi adicionado. Já pode entrar com o número ${form.phone}.`);
      setForm(empty);
      list.reload();
    } catch (er) { setError((er as Error).message); }
  }
  async function patch(id: string, body: object) {
    setError(null);
    try { await api(`/admin/couriers/${id}`, { method: 'PATCH', body }); list.reload(); }
    catch (er) { setError((er as Error).message); }
  }

  return (
    <>
      <h1>Estafetas</h1>
      <p className="muted small" style={{ marginTop: -8 }}>{list.data ? `${list.data.length} estafetas · ${online} disponíveis agora` : ''}. Atribua entregas em Encomendas.</p>
      {error && <div className="alert">{error}</div>}
      {ok && <div className="alert" style={{ background: '#e3f5ea', color: 'var(--ok)' }}>{ok}</div>}
      <Loading loading={list.loading && !list.data} error={list.error} />
      {list.data && (
        <table>
          <thead><tr><th>Nome</th><th>Telefone</th><th>Veículo</th><th>Estado</th><th>Entregas em curso</th><th></th></tr></thead>
          <tbody>
            {list.data.map((c) => (
              <tr key={c.id}>
                <td>{c.name}{c.isSuspended && <span className="badge err" style={{ marginLeft: 6 }}>Suspenso</span>}</td>
                <td className="small">{c.phone}</td>
                <td className="small">{c.courierProfile?.vehicle}{c.courierProfile?.plate ? ` · ${c.courierProfile.plate}` : ''}</td>
                <td>
                  {!c.courierProfile?.isVerified ? <span className="badge warn">Por verificar</span>
                    : c.courierProfile.isOnline ? <span className="badge ok">🟢 Disponível</span> : <span className="badge">Indisponível</span>}
                </td>
                <td>{c._count.courierDeliveries}</td>
                <td>
                  <button className="btn ghost sm" onClick={() => patch(c.id, { isVerified: !c.courierProfile?.isVerified })}>
                    {c.courierProfile?.isVerified ? 'Retirar verificação' : 'Verificar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form className="card" onSubmit={add} style={{ marginTop: 20 }}>
        <h2>Adicionar estafeta</h2>
        <p className="small muted" style={{ marginTop: -6 }}>Se o número já tem conta de cliente, essa conta passa a estafeta e mantém a palavra-passe.</p>
        <div className="grid k2">
          <div className="field"><label htmlFor="c-name">Nome</label><input id="c-name" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="c-phone">Telefone</label><input id="c-phone" required inputMode="tel" placeholder="923 000 000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="field"><label htmlFor="c-vehicle">Veículo</label>
            <select id="c-vehicle" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })}>{VEHICLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <div className="field"><label htmlFor="c-plate">Matrícula (opcional)</label><input id="c-plate" value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} /></div>
          <div className="field"><label htmlFor="c-pass">Palavra-passe inicial (conta nova)</label><input id="c-pass" type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        </div>
        <button className="btn">Adicionar</button>
      </form>
    </>
  );
}
