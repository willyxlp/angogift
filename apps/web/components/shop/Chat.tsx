'use client';
import Link from 'next/link';
import { KeyboardEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';

export type ChatMessage = {
  id: string; from: 'CUSTOMER' | 'STORE'; body: string; createdAt: string;
  orderId?: string | null; orderNumber?: string | null; sender?: { name: string };
};
type OrderRef = { id: string; number: string };

export function Avatar({ name, src }: { name: string; src?: string | null }) {
  return <span className="chat-av">{src ? <img src={src} alt="" /> : name.slice(0, 1).toUpperCase()}</span>;
}

const time = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale === 'pt' ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' });

/**
 * One conversation: messages, and a box to write. `mine` is the side the
 * reader is on. `orderHref` links an order reference to the reader's view of it.
 */
export function ChatPane({
  head, theirName, messages, mine, onSend, orders = [], defaultOrderId, orderHref, intro, aside,
}: {
  head: ReactNode;
  /** Shown on the other side's messages: the store's name, or the customer's. */
  theirName: string;
  messages: ChatMessage[];
  mine: 'CUSTOMER' | 'STORE';
  onSend: (body: string, orderId?: string) => Promise<unknown>;
  orders?: OrderRef[];
  defaultOrderId?: string | null;
  orderHref?: (id: string) => string;
  intro?: ReactNode;
  aside?: ReactNode;
}) {
  const { t, locale } = useT();
  const [body, setBody] = useState('');
  const [orderId, setOrderId] = useState(defaultOrderId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1]?.id;

  useEffect(() => { setOrderId(defaultOrderId ?? ''); }, [defaultOrderId]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [last]);

  async function send() {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(text, orderId || undefined);
      setBody('');
      setOrderId('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  return (
    <section className="card chat" aria-label={t('messages')}>
      <div className="chat-head">{head}</div>
      <div className="chat-body" aria-live="polite">
        {aside}
        {messages.length === 0 && intro && <div className="small muted" style={{ textAlign: 'center', padding: 20 }}>{intro}</div>}
        {messages.map((m) => (
          <div key={m.id} className={`bubble${m.from === mine ? ' mine' : ''}`}>
            {m.orderId && (
              <div className="ref">📦 {t('aboutOrder')}{' '}
                {orderHref ? <Link href={orderHref(m.orderId)}>{m.orderNumber ?? ''}</Link> : m.orderNumber}
              </div>
            )}
            {m.body}
            <div className="meta">{m.from !== mine ? theirName : mine === 'STORE' ? m.sender?.name ?? t('you') : t('you')} · {time(m.createdAt, locale)}</div>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {error && <div className="alert">{error}</div>}
        {orders.length > 0 && (
          <select value={orderId} onChange={(e) => setOrderId(e.target.value)} aria-label={t('aboutOrder')}>
            <option value="">{t('noOrderRef')}</option>
            {orders.map((o) => <option key={o.id} value={o.id}>{t('aboutOrder')} {o.number}</option>)}
          </select>
        )}
        <div className="row nowrap">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={onKey} maxLength={1000} placeholder={t('writeMessage')} aria-label={t('writeMessage')} rows={2} style={{ flex: 1 }} />
          <button className="btn" disabled={busy || !body.trim()}>{t('send')}</button>
        </div>
      </form>
    </section>
  );
}
