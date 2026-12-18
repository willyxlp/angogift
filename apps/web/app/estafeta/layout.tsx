'use client';
import { ReactNode } from 'react';
import { Shell } from '@/components/Shell';
import { useSession } from '@/lib/session';

export default function CourierLayout({ children }: { children: ReactNode }) {
  const { user, ready } = useSession();
  const allowed = user?.role === 'COURIER' || user?.role === 'ADMIN';
  return (
    <Shell title="Estafeta" portal="courier" subtitle={user?.name} links={[['/estafeta', 'Entregas'], ['/estafeta/ganhos', 'Ganhos']]}>
      {ready && user && !allowed ? <div className="card empty">Esta área é para os estafetas da EntreLaços.</div> : children}
    </Shell>
  );
}
