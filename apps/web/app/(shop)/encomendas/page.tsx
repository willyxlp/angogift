'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { OrderBadge } from '@/components/ui';
import { State } from '@/components/shop/ui';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Icon } from '@/components/icons';

export default function OrdersPage() {
  const { t, kz, date } = useT();
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => { if (ready && !user) router.replace('/login?next=/encomendas'); }, [ready, user, router]);
  const orders = useApi<any[]>(user ? '/orders' : null);

  return (
    <>
      <h1>{t('myOrders')}</h1>
      <State loading={!ready || (orders.loading && !orders.data)} error={orders.error} onRetry={orders.reload}>
        {orders.data?.length === 0 && (
          <div className="empty card big-empty"><div className="empty-ico"><Icon name="gift" size={34} /></div><h2>{t('noOrders')}</h2><Link href="/pesquisa" className="btn lg">{t('explore')}</Link></div>
        )}
        <div className="stack">
          {orders.data?.map((o) => (
            <Link key={o.id} href={`/encomendas/${o.id}`} className="card order-row">
              <div className="grow">
                <div className="row"><b>{o.store.name}</b><OrderBadge s={o.status} /></div>
                <div className="small muted">#{o.number} · {date(o.createdAt)}{o.isGift && o.recipientName ? ` · ${t('recipient')} ${o.recipientName}` : ''}</div>
                <div className="small">{o.items.map((i: any) => `${i.quantity}× ${i.name}`).join(', ')}</div>
              </div>
              <b>{kz(o.total)}</b>
            </Link>
          ))}
        </div>
      </State>
    </>
  );
}
