'use client';
import { FormEvent, useState } from 'react';
import { useStore } from '@/components/merchant/store-context';
import { api, uploadStoreImage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Icon } from '@/components/icons';

export default function SettingsPage() {
  const { store, reload } = useStore();
  const zones = useApi<any[]>('/catalog/zones');
  const [f, setF] = useState({
    name: store.name, description: store.description, phone: store.phone, address: store.address, policies: store.policies ?? '',
    logoUrl: store.logoUrl ?? '', coverUrl: store.coverUrl ?? '',
    offersPickup: store.offersPickup, offersStoreDelivery: store.offersStoreDelivery, offersPlatformDelivery: store.offersPlatformDelivery,
    storeDeliveryFee: store.storeDeliveryFee, minOrderValue: store.minOrderValue, giftWrapFee: store.giftWrapFee as number | null,
    zoneIds: store.serviceZones.map((z: any) => z.zoneId) as string[],
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const config = useApi<{ imageUploads: boolean }>('/config');
  async function upload(k: 'logoUrl' | 'coverUrl', file?: File) {
    if (!file) return;
    try { const url = await uploadStoreImage(store.id, file); setF((x) => ({ ...x, [k]: url })); }
    catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
  }
  const uploadBtn = (k: 'logoUrl' | 'coverUrl') => config.data?.imageUploads && (
    <label className="btn ghost sm upload" style={{ marginTop: 6 }}><Icon name="camera" size={16} /> Carregar imagem
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { upload(k, e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/merchant/stores/${store.id}`, { method: 'PATCH', body: { ...f, logoUrl: f.logoUrl || undefined, coverUrl: f.coverUrl || undefined } });
      setMsg({ ok: true, text: 'Guardado.' });
      reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }
  const check = (k: 'offersPickup' | 'offersStoreDelivery' | 'offersPlatformDelivery', label: string) => (
    <label className="row" style={{ fontWeight: 400 }}><input type="checkbox" style={{ width: 'auto' }} checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /> {label}</label>
  );

  return (
    <form onSubmit={save} style={{ maxWidth: 720 }}>
      <h1>Loja e entregas</h1>
      {msg && <div className={`alert ${msg.ok ? 'ok' : ''}`}>{msg.text}</div>}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>Perfil</h2>
        <div className="field"><label>Nome</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label>Descrição</label><textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="grid k2">
          <div className="field"><label>Telefone</label><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div className="field"><label>Morada</label><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></div>
          <div className="field"><label>Logótipo</label>{f.logoUrl && <img className="thumb" src={f.logoUrl} alt="" style={{ display: 'block', marginBottom: 6 }} />}<input value={f.logoUrl} placeholder="https://…" onChange={(e) => setF({ ...f, logoUrl: e.target.value })} />{uploadBtn('logoUrl')}</div>
          <div className="field"><label>Capa</label>{f.coverUrl && <img src={f.coverUrl} alt="" style={{ display: 'block', height: 44, borderRadius: 8, marginBottom: 6 }} />}<input value={f.coverUrl} placeholder="https://…" onChange={(e) => setF({ ...f, coverUrl: e.target.value })} />{uploadBtn('coverUrl')}</div>
        </div>
        <div className="field"><label>Políticas (trocas, cancelamentos…)</label><textarea value={f.policies} onChange={(e) => setF({ ...f, policies: e.target.value })} /></div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>Entregas</h2>
        {check('offersPickup', 'Levantamento na loja')}
        {check('offersPlatformDelivery', 'Entrega por estafetas EntreLaços (taxa por zona)')}
        {check('offersStoreDelivery', 'Entrega pelos meus próprios estafetas')}
        <div className="grid k2" style={{ marginTop: 12 }}>
          <div className="field"><label>Taxa da minha entrega (Kz)</label><input type="number" min={0} value={f.storeDeliveryFee} onChange={(e) => setF({ ...f, storeDeliveryFee: +e.target.value })} /></div>
          <div className="field"><label>Valor mínimo de encomenda (Kz)</label><input type="number" min={0} value={f.minOrderValue} onChange={(e) => setF({ ...f, minOrderValue: +e.target.value })} /></div>
          <div className="field"><label>Embrulho de presente (Kz, vazio = não oferece)</label><input type="number" min={0} value={f.giftWrapFee ?? ''} onChange={(e) => setF({ ...f, giftWrapFee: e.target.value === '' ? null : +e.target.value })} /></div>
        </div>
        <div className="field"><label>Zonas servidas pela entrega EntreLaços</label>
          <div className="row">
            {zones.data?.map((z) => (
              <label key={z.id} className="row small" style={{ fontWeight: 400, gap: 4 }}>
                <input type="checkbox" style={{ width: 'auto' }} checked={f.zoneIds.includes(z.id)}
                  onChange={(e) => setF({ ...f, zoneIds: e.target.checked ? [...f.zoneIds, z.id] : f.zoneIds.filter((x) => x !== z.id) })} />
                {z.municipality}
              </label>
            ))}
          </div>
        </div>
      </div>
      <button className="btn">Guardar alterações</button>
    </form>
  );
}
