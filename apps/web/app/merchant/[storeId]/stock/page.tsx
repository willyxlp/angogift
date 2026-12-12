'use client';
import { useState } from 'react';
import { Loading } from '@/components/ui';
import { useStore } from '@/components/merchant/store-context';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime } from '@/lib/format';

const REASON: Record<string, string> = { MANUAL_ADJUSTMENT: 'Ajuste manual', ORDER_RESERVED: 'Encomenda', ORDER_RELEASED: 'Encomenda cancelada', RESTOCK: 'Reposição' };

export default function StockPage() {
  const { store } = useStore();
  const products = useApi<any[]>(`/merchant/stores/${store.id}/products`);
  const movements = useApi<any[]>(`/merchant/stores/${store.id}/stock-movements`);
  const [delta, setDelta] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function adjust(variantId: string) {
    const n = parseInt(delta[variantId] ?? '', 10);
    if (!n) return;
    try {
      await api(`/merchant/stores/${store.id}/variants/${variantId}/stock`, { body: { delta: n } });
      setDelta({ ...delta, [variantId]: '' });
      setError(null);
      products.reload();
      movements.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const rows = (products.data ?? []).filter((p) => !p.isRemoved).flatMap((p) => p.variants.map((v: any) => ({ p, v })));
  const low = rows.filter(({ v }) => v.stock <= v.lowStockAt);

  return (
    <>
      <h1>Stock</h1>
      {low.length > 0 && <div className="alert" style={{ background: '#fdf3e0', color: '#8a5a12' }}>⚠️ {low.length} opção(ões) com stock baixo: {low.map(({ p, v }) => `${p.name} (${v.name}): ${v.stock}`).join(' · ')}</div>}
      {error && <div className="alert">{error}</div>}
      <Loading loading={products.loading} error={products.error} />
      {rows.length > 0 && (
        <table style={{ marginBottom: 24 }}>
          <thead><tr><th>Produto</th><th>Opção</th><th>Stock</th><th>Ajustar (+ entrada, − saída)</th></tr></thead>
          <tbody>
            {rows.map(({ p, v }) => (
              <tr key={v.id}>
                <td>{p.name}</td>
                <td>{v.name}</td>
                <td><b style={{ color: v.stock <= v.lowStockAt ? 'var(--err)' : undefined }}>{v.stock}</b></td>
                <td className="row" style={{ flexWrap: 'nowrap' }}>
                  <input type="number" style={{ width: 100 }} value={delta[v.id] ?? ''} onChange={(e) => setDelta({ ...delta, [v.id]: e.target.value })} placeholder="ex.: 5" />
                  <button className="btn sm" onClick={() => adjust(v.id)}>Aplicar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>Movimentos recentes</h2>
      <table>
        <thead><tr><th>Data</th><th>Produto</th><th>Movimento</th><th>Motivo</th></tr></thead>
        <tbody>
          {movements.data?.map((m) => (
            <tr key={m.id}>
              <td className="small">{dateTime(m.createdAt)}</td>
              <td className="small">{m.variant.product.name} ({m.variant.name})</td>
              <td style={{ color: m.delta > 0 ? 'var(--ok)' : 'var(--err)' }}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
              <td className="small">{REASON[m.reason]}{m.note && ` — ${m.note}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
