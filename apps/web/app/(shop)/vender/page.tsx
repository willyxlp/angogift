'use client';
import { Field } from '@/components/shop/ui';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

/** A business applies to sell; an admin approves it before it goes live. */
export default function SellPage() {
  const { t, name } = useT();
  const { user, refresh } = useSession();
  const zones = useApi<any[]>('/catalog/zones');
  const cats = useApi<any[]>('/catalog/categories');
  const [form, setForm] = useState({ name: '', description: '', phone: '', municipality: '', address: '', nif: '' });
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/merchant/stores', { body: { ...form, municipality: form.municipality || zones.data?.[0]?.municipality, nif: form.nif || undefined, categoryIds } });
      await refresh();
      setDone(true);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="sell">
      <div className="sell-cta" style={{ marginTop: 0 }}>
        <div><h1>{t('sellWithUs')}</h1><p>{t('sellPitch')}</p></div>
      </div>
      {!user ? (
        <div className="card empty">
          <p>{t('loginToContinue')}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link href="/login?next=/vender" className="btn">{t('login')}</Link>
            <Link href="/registar?next=/vender" className="btn ghost">{t('register')}</Link>
          </div>
        </div>
      ) : done ? (
        <div className="card"><div className="alert ok">✅ {t('applicationSent')}</div><Link href="/merchant" className="btn">{t('storePortal')} →</Link></div>
      ) : (
        <form className="card" onSubmit={submit}>
          <h2>{t('applyStore')}</h2>
          {error && <div className="alert">{error}</div>}
          <div className="grid k2">
            <Field label={t('storeName')}><input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={t('storePhone')}><input required inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="923 000 000" /></Field>
            <Field label={t('storeDescription')} className="span2"><textarea required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label={t('municipality')}>
              <select value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })}>{zones.data?.map((z) => <option key={z.id}>{z.municipality}</option>)}</select>
            </Field>
            <Field label={t('address')}><input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label={t('nif')}><input value={form.nif} onChange={(e) => setForm({ ...form, nif: e.target.value })} /></Field>
          </div>
          <div className="field"><label>{t('categories')}</label>
            <div className="row">
              {cats.data?.map((c) => (
                <label key={c.id} className="row small" style={{ fontWeight: 400, gap: 4 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={categoryIds.includes(c.id)}
                    onChange={(e) => setCategoryIds(e.target.checked ? [...categoryIds, c.id] : categoryIds.filter((x) => x !== c.id))} />
                  {name(c)}
                </label>
              ))}
            </div>
          </div>
          <button className="btn lg" disabled={busy}>{busy ? t('loading') : t('applyStore')}</button>
        </form>
      )}
    </div>
  );
}
