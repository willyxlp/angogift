'use client';
import { FormEvent, useState } from 'react';
import { Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { kz } from '@/lib/format';

export default function AdminZones() {
  const zones = useApi<any[]>('/admin/zones');
  const [f, setF] = useState({ municipality: '', fee: 2000, etaMins: 90 });
  async function save(z: { municipality: string; fee: number; etaMins: number; isActive?: boolean }) {
    await api('/admin/zones', { body: z });
    zones.reload();
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    await save(f);
    setF({ municipality: '', fee: 2000, etaMins: 90 });
  }
  return (
    <>
      <h1>Zonas de entrega</h1>
      <p className="muted">Taxa cobrada ao cliente pela entrega EntreLaços, por município de destino.</p>
      <Loading loading={zones.loading} error={zones.error} />
      <table style={{ marginBottom: 20 }}>
        <thead><tr><th>Município</th><th>Taxa</th><th>Tempo estimado</th><th>Ativa</th></tr></thead>
        <tbody>
          {zones.data?.map((z) => (
            <tr key={z.id}>
              <td>{z.municipality}</td>
              <td>{kz(z.fee)}</td>
              <td>{z.etaMins} min</td>
              <td><button className={`btn sm ${z.isActive ? '' : 'ghost'}`} onClick={() => save({ municipality: z.municipality, fee: z.fee, etaMins: z.etaMins, isActive: !z.isActive })}>{z.isActive ? 'Sim' : 'Não'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="card row" style={{ maxWidth: 640, flexWrap: 'nowrap', alignItems: 'end' }} onSubmit={add}>
        <div style={{ flex: 2 }}><label>Município</label><input required value={f.municipality} onChange={(e) => setF({ ...f, municipality: e.target.value })} /></div>
        <div style={{ flex: 1 }}><label>Taxa (Kz)</label><input type="number" value={f.fee} onChange={(e) => setF({ ...f, fee: +e.target.value })} /></div>
        <div style={{ flex: 1 }}><label>Minutos</label><input type="number" value={f.etaMins} onChange={(e) => setF({ ...f, etaMins: +e.target.value })} /></div>
        <button className="btn">Guardar</button>
      </form>
    </>
  );
}
