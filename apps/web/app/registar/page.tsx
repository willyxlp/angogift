'use client';
import { Field } from '@/components/shop/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Me, safeNext, useSession } from '@/lib/session';

function RegisterForm() {
  const { t, locale } = useT();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { signIn } = useSession();
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token, user } = await api<{ token: string; user: Me }>('/auth/register', { body: { ...form, email: form.email || undefined, locale } });
      signIn(token, user);
      router.replace(next ?? '/');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <form className="login" onSubmit={submit}>
      <Link href="/" className="logo">Ango<span>Gift</span></Link>
      <p className="muted" style={{ marginTop: 0 }}>{t('register')}</p>
      {error && <div className="alert">{error}</div>}
      <Field label={t('name')}><input value={form.name} onChange={set('name')} autoComplete="name" required minLength={2} /></Field>
      <Field label={t('phone')}><input value={form.phone} onChange={set('phone')} placeholder="923 000 000" inputMode="tel" autoComplete="tel" required /></Field>
      <Field label={t('email')}><input type="email" value={form.email} onChange={set('email')} autoComplete="email" /></Field>
      <Field label={t('password')}><input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" required minLength={8} placeholder={t('passwordHint')} /></Field>
      <button className="btn block" disabled={busy}>{busy ? t('loading') : t('register')}</button>
      <p className="small muted">{t('haveAccount')} <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>{t('login')}</Link></p>
    </form>
  );
}

export default function RegisterPage() {
  return <div className="login-wrap"><Suspense><RegisterForm /></Suspense></div>;
}
