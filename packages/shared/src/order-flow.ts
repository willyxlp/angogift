import { FulfilmentType, OrderStatus, StoreRole } from './statuses';

/** Who is acting on an order. */
export type Actor = 'CUSTOMER' | 'STORE' | 'COURIER' | 'ADMIN' | 'SYSTEM';

type Rule = { to: OrderStatus; by: Actor[]; only?: FulfilmentType[] };

const S = OrderStatus;
const F = FulfilmentType;

/**
 * The order state machine. AWAITING_PAYMENT -> CONFIRMED is SYSTEM only:
 * it happens when the backend verifies the payment, never from a client.
 */
const RULES: Record<OrderStatus, Rule[]> = {
  AWAITING_PAYMENT: [
    { to: S.CONFIRMED, by: ['SYSTEM'] },
    { to: S.CANCELLED, by: ['CUSTOMER', 'ADMIN', 'SYSTEM'] },
  ],
  CONFIRMED: [
    { to: S.ACCEPTED, by: ['STORE', 'ADMIN'] },
    { to: S.REJECTED, by: ['STORE', 'ADMIN'] },
    { to: S.CANCELLED, by: ['CUSTOMER', 'ADMIN'] },
  ],
  ACCEPTED: [
    { to: S.PREPARING, by: ['STORE', 'ADMIN'] },
    { to: S.CANCELLED, by: ['ADMIN'] },
  ],
  PREPARING: [
    { to: S.READY_FOR_PICKUP, by: ['STORE', 'ADMIN'], only: [F.PICKUP] },
    { to: S.AWAITING_COURIER, by: ['STORE', 'ADMIN'], only: [F.PLATFORM_DELIVERY] },
    { to: S.OUT_FOR_DELIVERY, by: ['STORE', 'ADMIN'], only: [F.STORE_DELIVERY] },
    { to: S.CANCELLED, by: ['ADMIN'] },
  ],
  READY_FOR_PICKUP: [
    { to: S.DELIVERED, by: ['STORE', 'ADMIN'] },
    { to: S.CANCELLED, by: ['ADMIN'] },
  ],
  AWAITING_COURIER: [
    { to: S.PICKED_UP, by: ['COURIER', 'ADMIN'] },
    { to: S.CANCELLED, by: ['ADMIN'] },
  ],
  PICKED_UP: [{ to: S.OUT_FOR_DELIVERY, by: ['COURIER', 'ADMIN'] }],
  OUT_FOR_DELIVERY: [
    { to: S.DELIVERED, by: ['COURIER', 'STORE', 'ADMIN'] },
    { to: S.DISPUTED, by: ['ADMIN'] },
  ],
  DELIVERED: [{ to: S.DISPUTED, by: ['CUSTOMER', 'ADMIN'] }],
  CANCELLED: [],
  REJECTED: [],
  DISPUTED: [
    { to: S.DELIVERED, by: ['ADMIN'] },
    { to: S.CANCELLED, by: ['ADMIN'] },
  ],
};

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
  fulfilment: FulfilmentType,
): boolean {
  return RULES[from].some(
    (r) => r.to === to && r.by.includes(actor) && (!r.only || r.only.includes(fulfilment)),
  );
}

export function nextStatuses(from: OrderStatus, actor: Actor, fulfilment: FulfilmentType): OrderStatus[] {
  return RULES[from]
    .filter((r) => r.by.includes(actor) && (!r.only || r.only.includes(fulfilment)))
    .map((r) => r.to);
}

/** Statuses after which the delivery confirmation code is needed to mark DELIVERED. */
export const REQUIRES_DELIVERY_CODE: OrderStatus[] = [S.OUT_FOR_DELIVERY, S.READY_FOR_PICKUP];

/** Store staff permissions (concept §9). */
export const STORE_PERMISSIONS = {
  manageOrders: [StoreRole.OWNER, StoreRole.MANAGER, StoreRole.EMPLOYEE],
  manageProducts: [StoreRole.OWNER, StoreRole.MANAGER],
  manageInventory: [StoreRole.OWNER, StoreRole.MANAGER, StoreRole.EMPLOYEE],
  manageStore: [StoreRole.OWNER],
  manageStaff: [StoreRole.OWNER],
  viewFinance: [StoreRole.OWNER, StoreRole.FINANCE],
} as const satisfies Record<string, readonly StoreRole[]>;
export type StorePermission = keyof typeof STORE_PERMISSIONS;

export function storeRoleCan(role: StoreRole, perm: StorePermission): boolean {
  return (STORE_PERMISSIONS[perm] as readonly StoreRole[]).includes(role);
}
