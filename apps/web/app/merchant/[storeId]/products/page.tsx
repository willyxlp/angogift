'use client';
import { FormEvent, useState } from 'react';
import { Loading, Modal } from '@/components/ui';
import { useStore } from '@/components/merchant/store-context';
import { api, uploadStoreImage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { kz } from '@/lib/format';

type Variant = { id?: string; name: string; priceDelta: number; stock: number };
const blank = { name: '', description: '', categoryId: '', price: 0, compareAtPrice: null as number | null, images: [''], isAvailable: true, isPersonalizable: false, prepTimeMins: 60, occasionIds: [] as string[], variants: [{ name: 'Padrão', priceDelta: 0, stock: 10 }] as Variant[] };

export default function ProductsPage() {
  const { store } = useStore();
  const products = useApi<any[]>(`/merchant/stores/${store.id}/products`);
  const cats = useApi<any[]>('/catalog/categories');
  const occs = useApi<any[]>('/catalog/occasions');
  const [editing, setEditing] = useState<(typeof blank & { id?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const config = useApi<{ imageUploads: boolean }>('/config');

  async function upload(files: FileList | null) {
    if (!files?.length || !editing) return;
    setUploading(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await uploadStoreImage(store.id, f));
      setEditing((e) => (e ? { ...e, images: [...e.images.filter(Boolean), ...urls] } : e));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function edit(p: any) {
    setError(null);
    setEditing({
      id: p.id, name: p.name, description: p.description, categoryId: p.categoryId, price: p.price, compareAtPrice: p.compareAtPrice,
      images: p.images.length ? p.images : [''], isAvailable: p.isAvailable, isPersonalizable: p.isPersonalizable, prepTimeMins: p.prepTimeMins,
      occasionIds: p.occasions.map((o: any) => o.occasionId), variants: p.variants,
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const { id, ...body } = editing;
    const payload = {
      ...body,
      images: body.images.filter(Boolean),
      compareAtPrice: body.compareAtPrice || undefined,
      variants: body.variants.map(({ id: vid, name, priceDelta, stock }) => (vid ? { id: vid, name, priceDelta } : { name, priceDelta, stock })),
    };
    try {
      await api(`/merchant/stores/${store.id}/products${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: payload });
      setEditing(null);
      products.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggle(p: any) {
    await api(`/merchant/stores/${store.id}/products/${p.id}`, { method: 'PATCH', body: { isAvailable: !p.isAvailable } });
    products.reload();
  }

  async function archive(p: any) {
    if (!confirm(`Remover "${p.name}" da loja?`)) return;
    await api(`/merchant/stores/${store.id}/products/${p.id}`, { method: 'DELETE' });
    products.reload();
  }

  const set = (patch: Partial<typeof blank>) => setEditing((e) => (e ? { ...e, ...patch } : e));
  const visible = (products.data ?? []).filter((p) => !p.isRemoved);

  return (
    <>
      <div className="row between"><h1>Produtos</h1><button className="btn" onClick={() => { setError(null); setEditing({ ...blank, categoryId: cats.data?.[0]?.id ?? '' }); }}>+ Novo produto</button></div>
      <Loading loading={products.loading} error={products.error} />
      {visible.length > 0 && (
        <table>
          <thead><tr><th></th><th>Produto</th><th>Categoria</th><th>Preço</th><th>Stock</th><th>Disponível</th><th></th></tr></thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td>{p.images[0] && <img className="thumb" src={p.images[0]} alt="" />}</td>
                <td><b>{p.name}</b><div className="small muted">{p.variants.map((v: any) => v.name).join(' · ')}</div></td>
                <td className="small">{p.category.namePt}</td>
                <td>{kz(p.price)}{p.compareAtPrice && <div className="small muted"><s>{kz(p.compareAtPrice)}</s></div>}</td>
                <td>{p.variants.reduce((s: number, v: any) => s + v.stock, 0)}</td>
                <td><button className={`btn sm ${p.isAvailable ? '' : 'ghost'}`} onClick={() => toggle(p)}>{p.isAvailable ? 'Sim' : 'Não'}</button></td>
                <td><div className="row nowrap"><button className="btn ghost sm" onClick={() => edit(p)}>Editar</button><button className="btn ghost sm" onClick={() => archive(p)}>Remover</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {products.data && visible.length === 0 && <div className="card empty">Ainda não tem produtos. Adicione o primeiro!</div>}

      {editing && (
        <Modal title={editing.id ? 'Editar produto' : 'Novo produto'} onClose={() => setEditing(null)}>
          {error && <div className="alert">{error}</div>}
          <form onSubmit={save}>
            <div className="field"><label>Nome</label><input required value={editing.name} onChange={(e) => set({ name: e.target.value })} /></div>
            <div className="field"><label>Descrição</label><textarea required value={editing.description} onChange={(e) => set({ description: e.target.value })} /></div>
            <div className="grid k2">
              <div className="field"><label>Categoria</label>
                <select value={editing.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.namePt}</option>)}</select>
              </div>
              <div className="field"><label>Tempo de preparação (min)</label><input type="number" min={0} value={editing.prepTimeMins} onChange={(e) => set({ prepTimeMins: +e.target.value })} /></div>
              <div className="field"><label>Preço (Kz)</label><input type="number" min={1} required value={editing.price || ''} onChange={(e) => set({ price: +e.target.value })} /></div>
              <div className="field"><label>Preço antes da promoção (opcional)</label><input type="number" min={0} value={editing.compareAtPrice ?? ''} onChange={(e) => set({ compareAtPrice: e.target.value ? +e.target.value : null })} /></div>
            </div>
            <div className="field"><label>Fotografias</label>
              {editing.images.some(Boolean) && (
                <div className="row" style={{ marginBottom: 8 }}>
                  {editing.images.filter(Boolean).map((url) => (
                    <div key={url} className="photo">
                      <img src={url} alt="" />
                      <button type="button" title="Remover" onClick={() => set({ images: editing.images.filter((x) => x !== url) })}>×</button>
                    </div>
                  ))}
                </div>
              )}
              {config.data?.imageUploads && (
                <label className="btn ghost sm upload">
                  {uploading ? 'A enviar…' : '📷 Carregar fotos'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={uploading} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
                </label>
              )}
              <details style={{ marginTop: 6 }}>
                <summary className="small muted">Ou colar links de imagens</summary>
                {editing.images.map((url, i) => (
                  <input key={i} style={{ margin: '6px 0 0' }} value={url} placeholder="https://…" onChange={(e) => set({ images: editing.images.map((x, j) => (j === i ? e.target.value : x)) })} />
                ))}
                <button type="button" className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => set({ images: [...editing.images, ''] })}>+ Link</button>
              </details>
            </div>
            <div className="field"><label>Opções (tamanho, sabor, cor…)</label>
              {editing.variants.map((v, i) => (
                <div key={v.id ?? i} className="row" style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
                  <input placeholder="Nome" value={v.name} onChange={(e) => set({ variants: editing.variants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  <input type="number" placeholder="+ Kz" title="Diferença de preço" value={v.priceDelta} onChange={(e) => set({ variants: editing.variants.map((x, j) => (j === i ? { ...x, priceDelta: +e.target.value } : x)) })} />
                  <input type="number" min={0} placeholder="Stock" title={v.id ? 'Altere o stock na página Stock' : 'Stock inicial'} disabled={!!v.id} value={v.stock} onChange={(e) => set({ variants: editing.variants.map((x, j) => (j === i ? { ...x, stock: +e.target.value } : x)) })} />
                </div>
              ))}
              <button type="button" className="btn ghost sm" onClick={() => set({ variants: [...editing.variants, { name: '', priceDelta: 0, stock: 0 }] })}>+ Opção</button>
            </div>
            <div className="field"><label>Ocasiões</label>
              <div className="row">
                {occs.data?.map((o) => (
                  <label key={o.id} className="row small" style={{ fontWeight: 400, gap: 4 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={editing.occasionIds.includes(o.id)}
                      onChange={(e) => set({ occasionIds: e.target.checked ? [...editing.occasionIds, o.id] : editing.occasionIds.filter((x) => x !== o.id) })} />
                    {o.emoji} {o.namePt}
                  </label>
                ))}
              </div>
            </div>
            <label className="row" style={{ fontWeight: 400 }}><input type="checkbox" style={{ width: 'auto' }} checked={editing.isPersonalizable} onChange={(e) => set({ isPersonalizable: e.target.checked })} /> O cliente pode personalizar (nome, mensagem…)</label>
            <div className="row" style={{ marginTop: 16 }}><button className="btn" disabled={uploading}>Guardar</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
