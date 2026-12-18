'use client';
import { ReactNode } from 'react';
import { statusPt, payStatusPt } from '@/lib/format';
import { CountUp, Skeleton } from '@/components/brand';
import { Icon } from '@/components/icons';

const ORDER_TONE: Record<string, string> = {
  AWAITING_PAYMENT: '', CONFIRMED: 'info', ACCEPTED: 'info', PREPARING: 'warn', READY_FOR_PICKUP: 'warn',
  AWAITING_COURIER: 'warn', PICKED_UP: 'warn', OUT_FOR_DELIVERY: 'warn', DELIVERED: 'ok',
  CANCELLED: 'err', REJECTED: 'err', DISPUTED: 'err',
};
const PAY_TONE: Record<string, string> = { PENDING: 'warn', CONFIRMED: 'ok', FAILED: 'err', CANCELLED: '', REFUNDED: 'info', PARTIALLY_REFUNDED: 'info' };
const STORE_TONE: Record<string, string> = { PENDING: 'warn', APPROVED: 'ok', REJECTED: 'err', SUSPENDED: 'err' };
const STORE_PT: Record<string, string> = { PENDING: 'Pendente', APPROVED: 'Aprovada', REJECTED: 'Recusada', SUSPENDED: 'Suspensa' };

export const OrderBadge = ({ s }: { s: string }) => <span className={`badge ${ORDER_TONE[s] ?? ''}`}>{statusPt(s)}</span>;
export const PayBadge = ({ s }: { s: string }) => <span className={`badge ${PAY_TONE[s] ?? ''}`}>{payStatusPt(s)}</span>;
export const StoreBadge = ({ s }: { s: string }) => <span className={`badge ${STORE_TONE[s] ?? ''}`}>{STORE_PT[s] ?? s}</span>;

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: string }) {
  return (
    <div className="card stat">
      <div className="label">{icon && <Icon name={icon} size={16} />}{label}</div>
      <div className="value"><CountUp value={value} /></div>
      {hint && <div className="small muted">{hint}</div>}
    </div>
  );
}

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="btn ghost sm" onClick={onClose}>✕ Fechar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Loading({ error, loading }: { error?: string | null; loading?: boolean }) {
  if (error) return <div className="alert">{error}</div>;
  if (loading) return <Skeleton rows={4} />;
  return null;
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="tabs">
      {options.map(([v, l]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}
