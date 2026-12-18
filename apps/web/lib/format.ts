import { formatKz, orderStatusLabel, paymentStatusLabel } from '@angogift/shared';

export const kz = (n: number | null | undefined) => formatKz(n ?? 0);
export const statusPt = (s: string) => (orderStatusLabel.pt as Record<string, string>)[s] ?? s;
export const payStatusPt = (s: string) => (paymentStatusLabel.pt as Record<string, string>)[s] ?? s;
export const dateTime = (d: string | Date) =>
  new Date(d).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' });
export const fulfilmentPt: Record<string, string> = {
  PLATFORM_DELIVERY: 'Entrega EntreLaços',
  STORE_DELIVERY: 'Entrega pela loja',
  PICKUP: 'Levantamento na loja',
};
export const methodPt: Record<string, string> = {
  MULTICAIXA_EXPRESS: 'Multicaixa Express',
  CASH_ON_DELIVERY: 'Numerário na entrega',
  BANK_TRANSFER: 'Transferência',
};
