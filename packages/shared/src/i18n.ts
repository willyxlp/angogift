import { OrderStatus, PaymentStatus } from './statuses';

export type Locale = 'pt' | 'en';
export const DEFAULT_LOCALE: Locale = 'pt';

export const orderStatusLabel: Record<Locale, Record<OrderStatus, string>> = {
  pt: {
    AWAITING_PAYMENT: 'A aguardar pagamento',
    CONFIRMED: 'Confirmado',
    ACCEPTED: 'Aceite pela loja',
    PREPARING: 'Em preparação',
    READY_FOR_PICKUP: 'Pronto para levantamento',
    AWAITING_COURIER: 'A aguardar estafeta',
    PICKED_UP: 'Recolhido pelo estafeta',
    OUT_FOR_DELIVERY: 'A caminho',
    DELIVERED: 'Entregue',
    CANCELLED: 'Cancelado',
    REJECTED: 'Recusado pela loja',
    DISPUTED: 'Em disputa',
  },
  en: {
    AWAITING_PAYMENT: 'Awaiting payment',
    CONFIRMED: 'Confirmed',
    ACCEPTED: 'Accepted by store',
    PREPARING: 'Preparing',
    READY_FOR_PICKUP: 'Ready for pickup',
    AWAITING_COURIER: 'Awaiting courier',
    PICKED_UP: 'Picked up',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
    REJECTED: 'Rejected by store',
    DISPUTED: 'Disputed',
  },
};

export const paymentStatusLabel: Record<Locale, Record<PaymentStatus, string>> = {
  pt: {
    PENDING: 'Pendente',
    CONFIRMED: 'Confirmado',
    FAILED: 'Falhou',
    CANCELLED: 'Cancelado',
    REFUNDED: 'Reembolsado',
    PARTIALLY_REFUNDED: 'Parcialmente reembolsado',
  },
  en: {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    FAILED: 'Failed',
    CANCELLED: 'Cancelled',
    REFUNDED: 'Refunded',
    PARTIALLY_REFUNDED: 'Partially refunded',
  },
};
