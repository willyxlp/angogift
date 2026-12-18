'use client';
import Link from 'next/link';
import { MapPicker, mapsLink, type Place } from '@/components/shop/Map';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { StoreBadge } from '@/components/ui';
import { Field, State } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Key, useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

type Tab = 'profile' | 'addresses' | 'favorites' | 'dates' | 'notifications';
const TABS: [Tab, Key][] = [['profile', 'profile'], ['addresses', 'addresses'], ['favorites', 'favorites'], ['dates', 'importantDates'], ['notifications', 'notifications']];

function Account() {
  const { t } = useT();
  const { user, ready } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'profile';
  useEffect(() => { if (ready && !user) router.replace(`/login?next=/conta`); }, [ready, user, router]);
  if (!user) return <State loading />;

  return (
    <div className="account">
      <aside className="card acc-nav">
        <div className="acc-who"><div className="avatar lg">{user.name.slice(0, 1).toUpperCase()}</div><div><b>{user.name}</b><div className="small muted">{user.phone}</div></div></div>
        {TABS.map(([k, l]) => <Link key={k} href={`/conta?tab=${k}`} className={tab === k ? 'on' : ''}>{t(l)}</Link>)}
        <Link href="/encomendas">{t('myOrders')}</Link>
        <a href="https://wa.me/244900000000" target="_blank" rel="noreferrer">{t('support')}</a>
      </aside>
      <div>
        {tab === 'profile' && <Profile />}
        {tab === 'addresses' && <Addresses />}
        {tab === 'favorites' && <Favorites />}
        {tab === 'dates' && <Dates />}
        {tab === 'notifications' && <Notifications />}
      </div>
    </div>
  );
}

function Profile() {
  const { t, locale, setLocale } = useT();
  const { user, refresh } = useSession();
  const [name, setName] = useState(user!.name);
  const [msg, setMsg] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    try { await api('/me', { method: 'PATCH', body: { name, locale } }); await refresh(); setMsg(t('saved')); } catch (err) { setMsg((err as Error).message); }
  }
  return (
    <div className="stack">
      <form className="card" onSubmit={save}>
        <h2>{t('profile')}</h2>
        {msg && <div className="alert ok">{msg}</div>}
        <div className="grid k2">
          <Field label={t('name')}><input value={name} onChange={(e) => setName(e.target.value)} minLength={2} required /></Field>
          <Field label={t('phone')}><input value={user!.phone} disabled /></Field>
          <Field label={t('language')}>
            <select value={locale} onChange={(e) => setLocale(e.target.value as 'pt' | 'en')}><option value="pt">Português</option><option value="en">English</option></select>
          </Field>
        </div>
        <button className="btn">{t('save')}</button>
      </form>
      <div className="card">
        <h2>{t('myStores')}</h2>
        {user!.memberships.length ? (
          <div className="stack">
            {user!.memberships.map((m) => (
              <div key={m.store.id} className="row between">
                <span><b>{m.store.name}</b> <StoreBadge s={m.store.status} /></span>
                <Link href={`/merchant/${m.store.id}`} className="btn ghost sm">{t('storePortal')} →</Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">{t('sellPitch')}</p>
        )}
        <Link href="/vender" className="btn ghost sm" style={{ marginTop: 10 }}>+ {t('applyStore')}</Link>
      </div>
    </div>
  );
}

function Addresses() {
  const { t } = useT();
  const list = useApi<any[]>('/me/addresses');
  const zones = useApi<any[]>('/catalog/zones');
  const [form, setForm] = useState({ label: '', municipality: '', street: '', reference: '' });
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/me/addresses', { body: { ...form, municipality: form.municipality || zones.data?.[0]?.municipality, reference: form.reference || undefined, ...(pin && { lat: pin.lat, lng: pin.lng }) } });
      setForm({ label: '', municipality: '', street: '', reference: '' });
      setPin(null);
      list.reload();
    } catch (er) { setErr((er as Error).message); }
  }
  return (
    <div className="card">
      <h2>{t('addresses')}</h2>
      <State loading={list.loading} error={list.error}>
        {list.data?.length === 0 && <p className="muted">{t('noAddresses')}</p>}
        {list.data?.map((a) => (
          <div key={a.id} className="row between list-row">
            <div><b>{a.label}</b> {a.isDefault && <span className="badge info">{t('defaultAddress')}</span>}<div className="small muted">{a.street}, {a.municipality}{a.reference ? ` · ${a.reference}` : ''}{a.lat != null && <> · <a href={mapsLink(a.lat, a.lng)} target="_blank" rel="noopener">{t('deliverySpot')}</a></>}</div></div>
            <button className="btn ghost sm" onClick={() => api(`/me/addresses/${a.id}`, { method: 'DELETE' }).then(list.reload)}>{t('remove')}</button>
          </div>
        ))}
      </State>
      <form onSubmit={add} className="grid k2" style={{ marginTop: 16 }}>
        {err && <div className="alert span2">{err}</div>}
        <div className="span2">
          <MapPicker value={pin} onPick={(p: Place) => {
            setPin({ lat: p.lat, lng: p.lng });
            setForm((f) => ({
              ...f,
              ...(p.street && { street: [p.street, p.neighbourhood].filter(Boolean).join(', ') }),
              ...(p.municipality && zones.data?.some((z) => z.municipality === p.municipality) && { municipality: p.municipality }),
            }));
          }} />
        </div>
        <Field label={t('label')}><input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
        <Field label={t('municipality')}>
          <select value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })}>{zones.data?.map((z) => <option key={z.id}>{z.municipality}</option>)}</select>
        </Field>
        <Field label={t('street')}><input required minLength={3} value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} /></Field>
        <Field label={t('reference')}><input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Field>
        <div><button className="btn">{t('add')}</button></div>
      </form>
    </div>
  );
}

function Favorites() {
  const { t, kz } = useT();
  const list = useApi<any[]>('/me/favorites');
  return (
    <div className="card">
      <h2>{t('favorites')}</h2>
      <State loading={list.loading} error={list.error}>
        {list.data?.length === 0 && <p className="muted">{t('noFavorites')}</p>}
        <div className="pgrid">
          {list.data?.map((f) => (
            <div key={f.id} className="pcard">
              <Link href={`/produto/${f.product.id}`}>
                <div className="pimg">{f.product.images[0] ? <img src={f.product.images[0]} alt="" /> : <div className="noimg"><Icon name="gift" size={28} /></div>}</div>
                <div className="pname">{f.product.name}</div>
              </Link>
              <div className="pstore">{f.product.store.name}</div>
              <div className="row between"><b className="brand-c">{kz(f.product.price)}</b>
                <button className="btn ghost sm" onClick={() => api(`/me/favorites/${f.product.id}`, { method: 'DELETE' }).then(list.reload)}><Icon name="heart" size={14} /> {t('remove')}</button></div>
            </div>
          ))}
        </div>
      </State>
    </div>
  );
}

function Dates() {
  const { t } = useT();
  const list = useApi<any[]>('/me/important-dates');
  const [form, setForm] = useState({ label: '', recipientName: '', month: 1, day: 1 });
  const [err, setErr] = useState<string | null>(null);
  async function add(e: FormEvent) {
    e.preventDefault();
    try { await api('/me/important-dates', { body: { ...form, recipientName: form.recipientName || undefined } }); setForm({ label: '', recipientName: '', month: 1, day: 1 }); list.reload(); }
    catch (er) { setErr((er as Error).message); }
  }
  return (
    <div className="card">
      <h2>{t('importantDates')}</h2>
      <p className="muted small">{t('noDates')}</p>
      <State loading={list.loading} error={list.error}>
        {list.data?.map((d) => (
          <div key={d.id} className="row between list-row">
            <div><b>{String(d.day).padStart(2, '0')}/{String(d.month).padStart(2, '0')}</b> · {d.label}{d.recipientName ? <span className="muted"> · {d.recipientName}</span> : null}</div>
            <div className="row">
              <Link href="/pesquisa?sort=popular" className="btn ghost sm">{t('explore')}</Link>
              <button className="btn ghost sm" onClick={() => api(`/me/important-dates/${d.id}`, { method: 'DELETE' }).then(list.reload)}>{t('remove')}</button>
            </div>
          </div>
        ))}
      </State>
      <form onSubmit={add} className="grid k4" style={{ marginTop: 16, alignItems: 'end' }}>
        {err && <div className="alert">{err}</div>}
        <Field label={t('dateLabel')}><input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
        <Field label={t('recipientName')}><input value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} /></Field>
        <Field label={t('day')}><input type="number" min={1} max={31} value={form.day} onChange={(e) => setForm({ ...form, day: +e.target.value })} /></Field>
        <Field label={t('month')}><input type="number" min={1} max={12} value={form.month} onChange={(e) => setForm({ ...form, month: +e.target.value })} /></Field>
        <div className="field"><button className="btn">{t('add')}</button></div>
      </form>
    </div>
  );
}

function Notifications() {
  const { t, date } = useT();
  const list = useApi<any[]>('/me/notifications');
  return (
    <div className="card">
      <div className="row between"><h2>{t('notifications')}</h2>
        {list.data?.some((n) => !n.readAt) && <button className="btn ghost sm" onClick={() => api('/me/notifications/read', { method: 'POST' }).then(list.reload)}>{t('markAllRead')}</button>}
      </div>
      <State loading={list.loading} error={list.error}>
        {list.data?.length === 0 && <p className="muted">{t('noNotifications')}</p>}
        {list.data?.map((n) => (
          <div key={n.id} className={`list-row${n.readAt ? '' : ' unread'}`}>
            <b>{n.title}</b><div className="small">{n.body}</div><div className="small muted">{date(n.createdAt)}</div>
          </div>
        ))}
      </State>
    </div>
  );
}

export default function AccountPage() {
  return <Suspense><Account /></Suspense>;
}
