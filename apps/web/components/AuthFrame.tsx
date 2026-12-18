'use client';
import { ReactNode } from 'react';
import { LogoMark } from '@/components/brand';
import { Icon } from '@/components/icons';

/** Split screen for login and sign-up: an animated brand panel beside the form. */
export function AuthFrame({ a, em, p, children }: { a: string; em: string; p: string; children: ReactNode }) {
  return (
    <div className="login-wrap">
      <aside className="login-art">
        <span className="blob a" /><span className="blob b" />
        <div className="big-heart"><LogoMark size={340} /></div>
        <div className="chips">
          <span><Icon name="flower" size={14} /> Flores</span><span><Icon name="cake" size={14} /> Bolos</span><span><Icon name="basket" size={14} /> Cabazes</span><span><Icon name="candy" size={14} /> Chocolates</span>
        </div>
        <div>
          <h2>{a} <em>{em}</em></h2>
          <p>{p}</p>
        </div>
        <div className="chips">
          <span><Icon name="card" size={14} /> Multicaixa Express</span><span><Icon name="truck" size={14} /> Luanda</span>
        </div>
      </aside>
      <div className="login-side">{children}</div>
    </div>
  );
}
