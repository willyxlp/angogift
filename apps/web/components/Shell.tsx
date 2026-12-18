'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { getToken } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Wordmark } from '@/components/brand';
import { Icon } from '@/components/icons';

/** Picks a nav icon from the link's last path segment. */
const ICONS: [RegExp, string][] = [
  [/\/mensagens$/, 'chat'], [/\/stock$/, 'stock'], [/\/products$/, 'box'], [/\/finance$/, 'wallet'], [/\/staff$/, 'users'],
  [/\/settings$/, 'settings'], [/^\/merchant$/, 'store'], [/^\/admin$/, 'chart'], [/\/orders$/, 'gift'], [/\/stores$/, 'store'],
  [/\/payments$/, 'card'], [/\/couriers$/, 'bike'], [/\/users$/, 'users'], [/\/zones$/, 'map'], [/^\/estafeta$/, 'truck'],
  [/\/ganhos$/, 'money'], [/^\/merchant\/[^/]+$/, 'gift'],
];
const iconFor = (href: string) => ICONS.find(([re]) => re.test(href))?.[1] ?? 'sparkle';

export function Shell({ title, subtitle, links, portal = 'store', children }: {
  title: string; subtitle?: string; links: [string, string][]; portal?: 'store' | 'admin' | 'courier'; children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const { user, signOut } = useSession();
  useEffect(() => {
    if (!getToken()) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [path, router]);
  return (
    <div className="shell" data-portal={portal}>
      <nav className="sidebar">
        <Link href="/" className="logo" aria-label="EntreLaços"><Wordmark size={32} light /></Link>
        <div className="sub">{title}</div>
        {subtitle && <div className="sub-name">{subtitle}</div>}
        <div className="nav-label">Menu</div>
        {links.map(([href, label]) => {
          const back = label.startsWith('←');
          const m = label.match(/^(.*) \((\d+)\)$/);
          return (
            <Link key={href} href={href} className={path === href ? 'active' : ''}>
              <Icon name={back ? 'back' : iconFor(href)} size={19} />
              <span>{back ? label.replace(/^←\s*/, '') : m ? m[1] : label}</span>
              {m && <span className="count">{m[2]}</span>}
            </Link>
          );
        })}
        <div className="spacer" />
        <Link href="/"><Icon name="external" size={19} /><span>Ver a loja EntreLaços</span></Link>
        <div className="side-user">
          {user && <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>}
          <div className="who">{user && <><b>{user.name}</b><span>{user.phone}</span></>}</div>
          <button onClick={() => { signOut(); router.replace('/login'); }} title="Terminar sessão" aria-label="Terminar sessão"><Icon name="logout" size={19} /></button>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
