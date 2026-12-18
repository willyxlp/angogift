'use client';
import { ReactNode } from 'react';
import { Shell } from '@/components/Shell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Shell title="Administração" portal="admin" links={[
      ['/admin', 'Visão geral'], ['/admin/orders', 'Encomendas'], ['/admin/stores', 'Lojas'],
      ['/admin/payments', 'Pagamentos'], ['/admin/couriers', 'Estafetas'], ['/admin/users', 'Utilizadores'], ['/admin/zones', 'Zonas de entrega'],
    ]}>
      {children}
    </Shell>
  );
}
