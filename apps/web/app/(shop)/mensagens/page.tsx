'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo } from 'react';
import { Avatar, ChatPane } from '@/components/shop/Chat';
import { State } from '@/components/shop/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

/**
 * Customer inbox. ?c=<conversation> opens a thread; ?loja=<store>&encomenda=<order>
 * opens the thread with that store (or a new one) with the order preselected.
 */
function Inbox() {
  const { t, date } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const { user, ready } = useSession();
  const c = params.get('c');
  const storeId = params.get('loja');
  const orderParam = params.get('encomenda');

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(`/mensagens${params.toString() ? `?${params}` : ''}`)}`);
  }, [ready, user, router, params]);

  const list = useApi<any[]>(user ? '/chats' : null, 15_000);
  const thread = useApi<any>(user && c ? `/chats/${c}` : null, 5_000);
  const orders = useApi<any[]>(user ? '/orders' : null);
  const stores = useApi<any[]>(storeId && !c ? '/catalog/stores' : null);

  // A link from a store or order page: open the existing thread with that store, if any.
  const existing = storeId ? list.data?.find((x) => x.storeId === storeId) : undefined;
  useEffect(() => {
    if (existing && !c) router.replace(`/mensagens?c=${existing.id}${orderParam ? `&encomenda=${orderParam}` : ''}`);
  }, [existing, c, orderParam, router]);

  // Opening a thread marks it read: refresh the badge in the header.
  useEffect(() => { if (thread.data) window.dispatchEvent(new Event('ag-chat')); }, [thread.data?.id, thread.data?.messages?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeStoreId = thread.data?.storeId ?? storeId;
  const orderRefs = useMemo(
    () => (orders.data ?? []).filter((o) => o.storeId === activeStoreId && o.status !== 'AWAITING_PAYMENT').map((o) => ({ id: o.id, number: o.number })),
    [orders.data, activeStoreId],
  );
  const newStore = !c && storeId && list.data && !existing ? stores.data?.find((s) => s.id === storeId) : null;
  const open = !!c || !!newStore;

  if (!user) return <div className="empty">{t('loading')}</div>;

  const pane = c ? (
    <State loading={thread.loading && !thread.data} error={thread.error}>
      {thread.data && (
        <ChatPane
          head={<><Link href="/mensagens" className="btn ghost sm show-sm" aria-label={t('previous')}>←</Link><Avatar name={thread.data.store.name} src={thread.data.store.logoUrl} />
            <div><b>{thread.data.store.name}</b><div className="small"><Link href={`/loja/${thread.data.store.slug}`}>{t('visitStore')}</Link></div></div></>}
          theirName={thread.data.store.name}
          messages={thread.data.messages}
          mine="CUSTOMER"
          orders={orderRefs}
          defaultOrderId={orderParam}
          orderHref={(id) => `/encomendas/${id}`}
          onSend={async (body, orderId) => { await api(`/chats/${c}/messages`, { body: { body, orderId } }); await Promise.all([thread.reload(), list.reload()]); }}
        />
      )}
    </State>
  ) : newStore ? (
    <ChatPane
      head={<><Link href="/mensagens" className="btn ghost sm show-sm" aria-label={t('previous')}>←</Link><Avatar name={newStore.name} src={newStore.logoUrl} /><b>{newStore.name}</b></>}
      theirName={newStore.name}
      messages={[]}
      mine="CUSTOMER"
      intro={t('chatIntro')}
      orders={orderRefs}
      defaultOrderId={orderParam}
      onSend={async (body, orderId) => {
        const convo = await api<{ id: string }>('/chats', { body: { storeId: newStore.id, body, orderId } });
        await list.reload();
        router.replace(`/mensagens?c=${convo.id}`);
      }}
    />
  ) : (
    <section className="card chat"><div className="empty small muted" style={{ alignSelf: 'center' }}>{list.data?.length ? t('chatIntro') : null}</div></section>
  );

  return (
    <>
      <h1>{t('messages')}</h1>
      <div className={`chat-layout${open ? ' has-open' : ''}`}>
        <nav className="card chat-list" aria-label={t('messages')}>
          <State loading={list.loading} error={list.error}>
            {list.data?.length === 0 && !newStore && <p className="muted small" style={{ padding: 16 }}>{t('noMessages')} <Link href="/lojas">{t('allStores')} →</Link></p>}
            {list.data?.map((x) => (
              <Link key={x.id} href={`/mensagens?c=${x.id}`} className={x.id === c ? 'on' : ''}>
                <Avatar name={x.store.name} src={x.store.logoUrl} />
                <span style={{ minWidth: 0 }}>
                  <div className="who">{x.store.name}</div>
                  <div className="last">{x.last ? `${x.last.from === 'CUSTOMER' ? `${t('you')}: ` : ''}${x.last.body}` : ''}</div>
                </span>
                <span className="small muted" style={{ display: 'grid', justifyItems: 'end', gap: 4 }}>
                  {x.last && date(x.last.createdAt).split(',')[0]}
                  {x.unread > 0 && x.id !== c && <span className="dot">{x.unread}</span>}
                </span>
              </Link>
            ))}
          </State>
        </nav>
        {pane}
      </div>
    </>
  );
}

export default function MessagesPage() {
  return <Suspense><Inbox /></Suspense>;
}
