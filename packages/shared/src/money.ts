/**
 * All money is stored as integer kwanza (Kz). AOA has centimos in theory but
 * retail prices are quoted in whole kwanza, so integers avoid float errors.
 */
export function formatKz(amount: number, locale: 'pt' | 'en' = 'pt'): string {
  const n = Math.round(amount);
  const formatted = new Intl.NumberFormat(locale === 'pt' ? 'pt-AO' : 'en-GB', {
    maximumFractionDigits: 0,
  }).format(n);
  return `${formatted} Kz`;
}

/** Commission in basis points (1000 = 10%). Applies to product value only. */
export function commissionFor(subtotal: number, commissionBps: number): number {
  return Math.round((subtotal * commissionBps) / 10000);
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  giftWrapFee: number;
  total: number;
  commission: number;
  storeEarnings: number;
}

/**
 * Commission is charged on product value after discount, not on delivery
 * (concept §14 asks for this to be explicit). Store-managed delivery fees go
 * to the store; platform delivery fees go to the platform.
 */
export function computeTotals(input: {
  subtotal: number;
  discount?: number;
  deliveryFee: number;
  giftWrapFee?: number;
  commissionBps: number;
  storeKeepsDeliveryFee: boolean;
}): OrderTotals {
  const discount = Math.min(input.discount ?? 0, input.subtotal);
  const giftWrapFee = input.giftWrapFee ?? 0;
  const productValue = input.subtotal - discount;
  const commission = commissionFor(productValue, input.commissionBps);
  const total = productValue + input.deliveryFee + giftWrapFee;
  const storeEarnings =
    productValue - commission + giftWrapFee + (input.storeKeepsDeliveryFee ? input.deliveryFee : 0);
  return { subtotal: input.subtotal, discount, deliveryFee: input.deliveryFee, giftWrapFee, total, commission, storeEarnings };
}
