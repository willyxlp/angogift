'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { api, setToken } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token, user } = await api('/auth/login', { body: { phone, password } });
      setToken(token);
      router.replace(next ?? (user.role === 'ADMIN' ? '/admin' : '/merchant'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <div className="logo">Ango<span>Gift</span></div>
      <p className="muted" style={{ marginTop: 0 }}>Portal de lojas e administração</p>
      {error && <div className="alert">{error}</div>}
      <div className="field">
        <label>Telefone</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="923 000 000" inputMode="tel" required />
      </div>
      <div className="field">
        <label>Palavra-passe</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'A entrar…' : 'Entrar'}</button>
      <p className="small muted">Ainda não vende na AngoGift? Crie uma conta na app e registe a sua loja em <b>Lojas</b>.</p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="login-wrap">
      <Suspense><LoginForm /></Suspense>
    </div>
  );
}
