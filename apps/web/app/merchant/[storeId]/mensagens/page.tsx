'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { Avatar, ChatPane } from '@/components/shop/Chat';
import { useStore } from '@/components/merchant/store-context';
import { Loading, OrderBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, kz } from '@/lib/format';

/** The store's inbox: customers write from the store, product and order pages. */
function StoreInbox() {
  const { store } = useStore();
  const params = useSearchParams();
  const c = params.get('c');
  const base = `/merchant/${store.id}/mensagens`;
  const list = useApi<any[]>(`/merchant/stores/${store.id}/chats`, 15_000);
  const thread = useApi<any>(c ? `/merchant/stores/${store.id}/chats/${c}` : null, 5_000);

  useEffect(() => { if (thread.data) window.dispatchEvent(new Event('ag-chat')); }, [thread.data?.id, thread.data?.messages?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <h1>Mensagens</h1>
      <p className="muted small" style={{ marginTop: -8 }}>Os clientes falam com a loja aqui, em vez de telefonar. Responda depressa: aparece na conta do cliente e ele recebe uma notificação.</p>
      <div className={`chat-layout${c ? ' has-open' : ''}`}>
        <nav className="card chat-list" aria-label="Conversas">
          <Loading loading={list.loading && !list.data} error={list.error} />
          {list.data?.length === 0 && <p className="muted small" style={{ padding: 16 }}>Ainda não há mensagens de clientes.</p>}
          {list.data?.map((x) => (
            <Link key={x.id} href={`${base}?c=${x.id}`} className={x.id === c ? 'on' : ''}>
              <Avatar name={x.customer.name} />
              <span style={{ minWidth: 0 }}>
                <div className="who">{x.customer.name}</div>
                <div className="last">{x.last ? `${x.last.from === 'STORE' ? 'Loja: ' : ''}${x.last.body}` : ''}</div>
              </span>
              <span className="small muted" style={{ display: 'grid', justifyItems: 'end', gap: 4 }}>
                {x.last && dateTime(x.last.createdAt).split(',')[0]}
                {x.unread > 0 && x.id !== c && <span className="dot">{x.unread}</span>}
              </span>
            </Link>
          ))}
        </nav>
        {c ? (
          thread.data ? (
            <ChatPane
              head={<><Link href={base} className="btn ghost sm show-sm">←</Link><Avatar name={thread.data.customer.name} /><b>{thread.data.customer.name}</b></>}
              theirName={thread.data.customer.name}
              messages={thread.data.messages}
              mine="STORE"
              orders={thread.data.orders}
              defaultOrderId={params.get('encomenda')}
              orderHref={(id) => `/merchant/${store.id}?encomenda=${id}`}
              aside={thread.data.orders.length > 0 && (
                <div className="card small" style={{ marginBottom: 8 }}>
                  <b>Encomendas deste cliente</b>
                  {thread.data.orders.map((o: any) => (
                    <div key={o.id} className="row between" style={{ marginTop: 6 }}>
                      <Link href={`/merchant/${store.id}?encomenda=${o.id}`}>{o.number}</Link>
                      <span className="muted">{dateTime(o.createdAt)}</span>
                      <span>{kz(o.total)}</span>
                      <OrderBadge s={o.status} />
                    </div>
                  ))}
                </div>
              )}
              onSend={async (body, orderId) => {
                await api(`/merchant/stores/${store.id}/chats/${c}/messages`, { body: { body, orderId } });
                await Promise.all([thread.reload(), list.reload()]);
              }}
            />
          ) : <section className="card chat"><Loading loading={thread.loading} error={thread.error} /></section>
        ) : (
          <section className="card chat"><div className="empty small muted" style={{ alignSelf: 'center' }}>Escolha uma conversa.</div></section>
        )}
      </div>
    </>
  );
}

export default function StoreMessagesPage() {
  return <Suspense><StoreInbox /></Suspense>;
}
