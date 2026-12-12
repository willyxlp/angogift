import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, computeTotals, formatKz, nextStatuses, storeRoleCan } from './index';

test('only the system confirms payment', () => {
  assert.equal(canTransition('AWAITING_PAYMENT', 'CONFIRMED', 'CUSTOMER', 'PICKUP'), false);
  assert.equal(canTransition('AWAITING_PAYMENT', 'CONFIRMED', 'STORE', 'PICKUP'), false);
  assert.equal(canTransition('AWAITING_PAYMENT', 'CONFIRMED', 'SYSTEM', 'PICKUP'), true);
});

test('fulfilment type decides the step after preparing', () => {
  assert.deepEqual(nextStatuses('PREPARING', 'STORE', 'PICKUP'), ['READY_FOR_PICKUP']);
  assert.deepEqual(nextStatuses('PREPARING', 'STORE', 'PLATFORM_DELIVERY'), ['AWAITING_COURIER']);
  assert.deepEqual(nextStatuses('PREPARING', 'STORE', 'STORE_DELIVERY'), ['OUT_FOR_DELIVERY']);
});

test('commission example from the concept: 20,000 Kz at 10%', () => {
  const t = computeTotals({ subtotal: 20000, deliveryFee: 1500, commissionBps: 1000, storeKeepsDeliveryFee: false });
  assert.equal(t.commission, 2000);
  assert.equal(t.storeEarnings, 18000);
  assert.equal(t.total, 21500);
});

test('store delivery fee goes to the store', () => {
  const t = computeTotals({ subtotal: 10000, discount: 1000, deliveryFee: 1000, commissionBps: 1000, storeKeepsDeliveryFee: true });
  assert.equal(t.commission, 900);
  assert.equal(t.storeEarnings, 9100);
  assert.equal(t.total, 10000);
});

test('finance role sees money but cannot manage orders', () => {
  assert.equal(storeRoleCan('FINANCE', 'viewFinance'), true);
  assert.equal(storeRoleCan('FINANCE', 'manageOrders'), false);
  assert.equal(storeRoleCan('EMPLOYEE', 'manageProducts'), false);
});

test('formats kwanza', () => {
  assert.match(formatKz(25000), /25.000 Kz/);
});
