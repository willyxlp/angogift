import { useState } from 'react';
import { api } from '../lib/api';
import { homeFor, Me, useSession } from '../lib/session';
import { go } from './shims/router';
import { reset } from './mock/server';

const ROLES: [string, string, string][] = [
  ['Cliente (Ana)', '923000001', '/'],
  ['Florista (dona)', '+244923000101', '/merchant'],
  ['Pastelaria (dona)', '+244923000102', '/merchant'],
  ['Estafeta (Mateus)', '+244923000201', '/estafeta'],
  ['Administração', '+244900000001', '/admin'],
];

/** Preview only: switch demo accounts in one click and reset the demo data. */
export function PreviewBar() {
  const { user, signIn } = useSession();
  // Opens by itself on a first visit, so people find the demo accounts.
  const [open, setOpen] = useState(() => !localStorage.getItem('ag_token') && !sessionStorage.getItem('ag_pv_seen'));
  if (open) sessionStorage.setItem('ag_pv_seen', '1');
  async function as(phone: string, to: string) {
    const { token, user: u } = await api<{ token: string; user: Me }>('/auth/login', { body: { phone, password: 'angogift123' } });
    signIn(token, u);
    setOpen(false);
    go(to === '/merchant' && u.memberships[0] ? `/merchant/${u.memberships[0].store.id}` : to || homeFor(u));
  }
  return (
    <div className={`pv${open ? ' open' : ''}`}>
      <button className="pv-tab" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b>Pré-visualização</b> · {user ? user.name : 'sem sessão'} {open ? '▾' : '▴'}
      </button>
      {open && (
        <div className="pv-body">
          <div className="small muted">Entrar como (palavra-passe de todas: angogift123)</div>
          <div className="pv-roles">
            {ROLES.map(([label, phone, to]) => <button key={phone} className="btn ghost sm" onClick={() => as(phone, to)}>{label}</button>)}
          </div>
          <div className="small muted">Os dados ficam só neste navegador. Pagamentos são simulados.</div>
          <button className="btn ghost sm" onClick={() => { reset(); localStorage.removeItem('ag_cart'); localStorage.removeItem('ag_token'); location.hash = '#/'; location.reload(); }}>Repor dados de demonstração</button>
        </div>
      )}
    </div>
  );
}
