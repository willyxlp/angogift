'use client';
import { useParams } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { StoreBadge } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { StoreContext } from '@/components/merchant/store-context';

export default function StoreLayout({ children }: { children: ReactNode }) {
  const { storeId } = useParams<{ storeId: string }>();
  const store = useApi(`/merchant/stores/${storeId}`);
  const role: string = store.data?.myRole ?? '';
  const base = `/merchant/${storeId}`;
  const canChat = ['OWNER', 'MANAGER', 'EMPLOYEE', 'ADMIN'].includes(role);
  const chats = useApi<{ unread: number }[]>(canChat ? `/merchant/stores/${storeId}/chats` : null, 30_000);
  useEffect(() => {
    const r = () => chats.reload();
    window.addEventListener('ag-chat', r);
    return () => window.removeEventListener('ag-chat', r);
  }, [chats.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = chats.data?.reduce((n, c) => n + c.unread, 0) ?? 0;
  const links: [string, string][] = [];
  if (['OWNER', 'MANAGER', 'EMPLOYEE', 'ADMIN'].includes(role)) links.push([base, 'Encomendas'], [`${base}/mensagens`, unread ? `Mensagens (${unread})` : 'Mensagens'], [`${base}/stock`, 'Stock']);
  if (['OWNER', 'MANAGER', 'ADMIN'].includes(role)) links.push([`${base}/products`, 'Produtos']);
  if (['OWNER', 'FINANCE', 'ADMIN'].includes(role)) links.push([`${base}/finance`, 'Vendas e ganhos']);
  if (['OWNER', 'ADMIN'].includes(role)) links.push([`${base}/staff`, 'Equipa'], [`${base}/settings`, 'Loja e entregas']);
  links.push(['/merchant', '← Todas as lojas']);

  return (
    <Shell title="Portal da loja" subtitle={store.data?.name} links={links}>
      {store.data && store.data.status !== 'APPROVED' && (
        <div className="alert" style={{ background: '#fdf3e0', color: '#8a5a12' }}>
          Estado da loja: <StoreBadge s={store.data.status} />. A loja só aparece aos clientes depois de aprovada.
        </div>
      )}
      {store.error && <div className="alert">{store.error}</div>}
      {store.data && <StoreContext.Provider value={{ store: store.data, reload: store.reload }}>{children}</StoreContext.Provider>}
    </Shell>
  );
}
