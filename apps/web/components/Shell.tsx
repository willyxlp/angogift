'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { getToken } from '@/lib/api';
import { useSession } from '@/lib/session';

export function Shell({ title, subtitle, links, children }: { title: string; subtitle?: string; links: [string, string][]; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { signOut } = useSession();
  useEffect(() => {
    if (!getToken()) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [path, router]);
  return (
    <div className="shell">
      <nav className="sidebar">
        <div className="logo">Ango<span>Gift</span></div>
        <div className="sub">{title}{subtitle ? ` · ${subtitle}` : ''}</div>
        {links.map(([href, label]) => (
          <Link key={href} href={href} className={path === href ? 'active' : ''}>{label}</Link>
        ))}
        <div className="spacer" />
        <Link href="/">↗ Ver o site AngoGift</Link>
        <button onClick={() => { signOut(); router.replace('/login'); }}>Terminar sessão</button>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
