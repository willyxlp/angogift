'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Loading, StoreBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi, useMe } from '@/lib/hooks';
import { LogoMark } from '@/components/brand';
import { Icon } from '@/components/icons';

export default function MerchantHome() {
  const me = useMe();
  const zones = useApi<{ municipality: string }[]>('/catalog/zones');
  const cats = useApi<{ id: string; namePt: string }[]>('/catalog/categories');
  const [form, setForm] = useState({ name: '', description: '', phone: '', municipality: 'Ingombota', address: '', nif: '', categoryIds: [] as string[] });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function apply(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/merchant/stores', { body: { ...form, nif: form.nif || undefined } });
      setMsg({ ok: true, text: 'Pedido enviado. A equipa EntreLaços vai verificar a sua loja e responder em breve.' });
      me.reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <Shell title="Portal da loja" links={[['/merchant', 'As minhas lojas']]}>
      <div className="page-kicker">Portal da loja</div>
      <h1>As minhas lojas</h1>
      <Loading loading={me.loading} error={me.error} />
      <div className="grid k2" style={{ marginBottom: 28 }}>
        {me.data?.memberships.map((m) => (
          <Link key={m.store.id} href={`/merchant/${m.store.id}`} className="card store-pick">
            <LogoMark size={150} animate={false} />
            <div className="row between"><h2 style={{ margin: 0 }}>{m.store.name}</h2><StoreBadge s={m.store.status} /></div>
            <div className="muted small">O seu perfil: {m.role}</div>
            <span className="go">Abrir o portal <Icon name="arrow" size={18} /></span>
          </Link>
        ))}
        {me.data && me.data.memberships.length === 0 && <div className="card muted">Ainda não tem nenhuma loja.</div>}
      </div>

      <div className="card" style={{ maxWidth: 640 }}>
        <h2>Registar uma loja</h2>
        <p className="muted small">Florista, pastelaria, loja de presentes… Depois de aprovada, a sua loja aparece no site e na app EntreLaços.</p>
        {msg && <div className={`alert ${msg.ok ? 'ok' : ''}`}>{msg.text}</div>}
        <form onSubmit={apply}>
          <div className="field"><label>Nome da loja</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label>Descrição</label><textarea required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid k2">
            <div className="field"><label>Telefone</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="field"><label>NIF (opcional)</label><input value={form.nif} onChange={(e) => setForm({ ...form, nif: e.target.value })} /></div>
          </div>
          <div className="grid k2">
            <div className="field"><label>Município</label>
              <select value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })}>
                {zones.data?.map((z) => <option key={z.municipality}>{z.municipality}</option>)}
              </select>
            </div>
            <div className="field"><label>Morada</label><input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <div className="field"><label>O que vende</label>
            <div className="row">
              {cats.data?.map((c) => (
                <label key={c.id} className="row small" style={{ fontWeight: 400, gap: 4 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={form.categoryIds.includes(c.id)}
                    onChange={(e) => setForm({ ...form, categoryIds: e.target.checked ? [...form.categoryIds, c.id] : form.categoryIds.filter((x) => x !== c.id) })} />
                  {c.namePt}
                </label>
              ))}
            </div>
          </div>
          <button className="btn">Enviar pedido</button>
        </form>
      </div>
    </Shell>
  );
}
