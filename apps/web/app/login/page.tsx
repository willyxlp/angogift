'use client';
import { Field } from '@/components/shop/ui';
import { Wordmark } from '@/components/brand';
import { AuthFrame } from '@/components/AuthFrame';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { homeFor, Me, safeNext, useSession } from '@/lib/session';

function LoginForm() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { signIn } = useSession();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token, user } = await api<{ token: string; user: Me }>('/auth/login', { body: { phone, password } });
      signIn(token, user);
      router.replace(next && next !== '/' ? next : homeFor(user));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <Link href="/" className="logo" aria-label="EntreLaços"><Wordmark size={40} /></Link>
      <h1>{t('welcome')}</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>{t('loginToContinue')}</p>
      {error && <div className="alert">{error}</div>}
      <Field label={t('phone')}>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="923 000 000" inputMode="tel" autoComplete="tel" required />
      </Field>
      <Field label={t('password')}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </Field>
      <button className="btn block" disabled={busy}>{busy ? t('loading') : t('login')}</button>
      <p className="small muted">{t('noAccount')} <Link href={`/registar${next ? `?next=${encodeURIComponent(next)}` : ''}`}>{t('register')}</Link></p>
    </form>
  );
}

function Frame() {
  const { t } = useT();
  return <AuthFrame a={t('loginArtA')} em={t('loginArtEm')} p={t('loginArtP')}><LoginForm /></AuthFrame>;
}

export default function LoginPage() {
  return <Suspense><Frame /></Suspense>;
}
