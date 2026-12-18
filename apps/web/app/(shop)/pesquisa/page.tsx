'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Chip, Field, ProductGrid, State } from '@/components/shop/ui';
import { useArea } from '@/lib/area';
import { useApi } from '@/lib/hooks';
import { Key, useT } from '@/lib/i18n';

const SORTS: [string, Key][] = [['relevance', 'relevance'], ['popular', 'popular'], ['price_asc', 'priceAsc'], ['price_desc', 'priceDesc'], ['fastest', 'fastest']];
const PAGE_SIZE = 24;

function Search() {
  const { t, name } = useT();
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { municipality } = useArea();
  const cats = useApi<any[]>('/catalog/categories');
  const occs = useApi<any[]>('/catalog/occasions');

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const occasion = params.get('occasion') ?? '';
  const sort = params.get('sort') ?? 'relevance';
  const page = Number(params.get('page') ?? 1);
  const onlyMyArea = params.get('area') === '1';
  const [minPrice, setMin] = useState(params.get('minPrice') ?? '');
  const [maxPrice, setMax] = useState(params.get('maxPrice') ?? '');
  useEffect(() => { setMin(params.get('minPrice') ?? ''); setMax(params.get('maxPrice') ?? ''); }, [params]);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in patch)) next.delete('page');
    router.push(`${path}?${next.toString()}`, { scroll: false });
  };

  const query = new URLSearchParams({ sort, page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) query.set('q', q);
  if (category) query.set('category', category);
  if (occasion) query.set('occasion', occasion);
  if (params.get('minPrice')) query.set('minPrice', params.get('minPrice')!);
  if (params.get('maxPrice')) query.set('maxPrice', params.get('maxPrice')!);
  if (onlyMyArea) query.set('municipality', municipality);
  const res = useApi<{ items: any[]; total: number }>(`/catalog/products?${query.toString()}`);
  const pages = res.data ? Math.ceil(res.data.total / PAGE_SIZE) : 1;

  const title = q ? `“${q}”`
    : category ? (cats.data?.find((c) => c.slug === category) && name(cats.data.find((c) => c.slug === category)))
    : occasion ? occs.data?.find((o) => o.slug === occasion) && `${occs.data.find((o) => o.slug === occasion).emoji ?? ''} ${name(occs.data.find((o) => o.slug === occasion))}`
    : t('explore');

  return (
    <div className="search-page">
      <aside className="filters card">
        <h3>{t('filters')}</h3>
        <Field label={t('categories')}>
          <select value={category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">{t('anyCategory')}</option>
            {cats.data?.map((c) => <option key={c.id} value={c.slug}>{name(c)}</option>)}
          </select>
        </Field>
        <Field label={t('occasions')}>
          <select value={occasion} onChange={(e) => set({ occasion: e.target.value })}>
            <option value="">{t('anyOccasion')}</option>
            {occs.data?.map((o) => <option key={o.id} value={o.slug}>{o.emoji} {name(o)}</option>)}
          </select>
        </Field>
        <form className="field" onSubmit={(e) => { e.preventDefault(); set({ minPrice, maxPrice }); }}>
          <label>Kz</label>
          <div className="row nowrap">
            <input type="number" min={0} aria-label={`${t('minPrice')} (Kz)`} placeholder={t('minPrice')} value={minPrice} onChange={(e) => setMin(e.target.value)} />
            <input type="number" min={0} aria-label={`${t('maxPrice')} (Kz)`} placeholder={t('maxPrice')} value={maxPrice} onChange={(e) => setMax(e.target.value)} />
            <button className="btn ghost sm">OK</button>
          </div>
        </form>
        <label className="row small" style={{ fontWeight: 400 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={onlyMyArea} onChange={(e) => set({ area: e.target.checked ? '1' : null })} />
          {t('deliversIn')} {municipality}
        </label>
        <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => router.push(q ? `${path}?q=${encodeURIComponent(q)}` : path)}>{t('clear')}</button>
      </aside>

      <div>
        <div className="row between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>{title}</h1>
            {res.data && <div className="small muted">{res.data.total} {t('results')}</div>}
          </div>
          <div className="row">
            {SORTS.map(([v, k]) => <Chip key={v} on={sort === v} onClick={() => set({ sort: v })}>{t(k)}</Chip>)}
          </div>
        </div>
        <State loading={res.loading && !res.data} error={res.error} onRetry={res.reload}>
          {res.data && (res.data.items.length ? <ProductGrid items={res.data.items} /> : <div className="empty card">🔎 {t('noResults')}</div>)}
        </State>
        {pages > 1 && (
          <div className="row" style={{ justifyContent: 'center', marginTop: 20 }}>
            <button className="btn ghost sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>← {t('previous')}</button>
            <span className="small muted">{t('page')} {page} / {pages}</span>
            <button className="btn ghost sm" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>{t('next')} →</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return <Suspense><Search /></Suspense>;
}
