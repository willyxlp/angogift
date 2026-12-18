/**
 * End-to-end flow against a real Postgres (seeded): browse -> checkout -> pay
 * with sandbox Multicaixa Express -> store prepares -> admin assigns courier ->
 * courier delivers with the customer's code. Plus the security edge cases.
 * Run `pnpm db:seed` first.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';
import { sign, SIGNATURE_HEADER } from '../src/payments/providers/sandbox-mcx.provider';

process.env.JWT_SECRET ??= 'test-secret';
process.env.MCX_WEBHOOK_SECRET ??= 'dev-webhook-secret';

let app: INestApplication;
let http: ReturnType<typeof request>;
const login = async (phone: string) =>
  (await http.post('/v1/auth/login').send({ phone, password: 'angogift123' }).expect(201)).body.token as string;

let customer: string, owner: string, employee: string, finance: string, admin: string, courier: string;
let storeId: string;

beforeAll(async () => {
  app = await createApp();
  await app.init();
  http = request(app.getHttpServer());
  [customer, owner, employee, finance, admin, courier] = await Promise.all([
    login('923000001'), login('+244923000101'), login('+244923000110'), login('+244923000111'), login('+244900000001'), login('+244923000201'),
  ]);
});
afterAll(() => app.close());

async function firstProduct(storeSlug: string) {
  const store = (await http.get(`/v1/catalog/stores/${storeSlug}`).expect(200)).body;
  storeId = store.id;
  const product = (await http.get(`/v1/catalog/products/${store.products[0].id}`).expect(200)).body;
  return { store, product };
}

function checkout(body: object, key?: string) {
  const req = http.post('/v1/orders').set('Authorization', `Bearer ${customer}`);
  if (key) req.set('Idempotency-Key', key);
  return req.send(body);
}

test('catalog: home, search and filters', async () => {
  const home = (await http.get('/v1/catalog/home?municipality=Talatona').expect(200)).body;
  expect(home.categories.length).toBeGreaterThan(5);
  expect(home.nearbyStores.length).toBeGreaterThan(0);
  const res = (await http.get('/v1/catalog/products?q=rosas&maxPrice=30000').expect(200)).body;
  expect(res.items.every((p: { price: number }) => p.price <= 30000)).toBe(true);
  expect(res.items.length).toBeGreaterThan(0);
  // Pending stores are invisible.
  await http.get('/v1/catalog/stores/chocolataria-mussulo').expect(404);
});

test('full gift order: pay, prepare, deliver with code', async () => {
  const { product } = await firstProduct('flores-da-ilha');
  const variant = product.variants[0];
  const body = {
    storeId: product.store.id, fulfilment: 'PLATFORM_DELIVERY', deliveryMunicipality: 'Talatona', deliveryAddress: 'Rua 12, Casa 34',
    isGift: true, recipientName: 'Maria', recipientPhone: '+244923111222', giftMessage: 'Parabéns mãe!', giftWrap: true,
    items: [{ productId: product.id, variantId: variant.id, quantity: 1 }], couponCode: 'bemvindo',
  };
  const quote = (await http.post('/v1/orders/quote').set('Authorization', `Bearer ${customer}`).send(body).expect(201)).body;
  expect(quote.discount).toBe(Math.round(product.price * 0.1));
  expect(quote.deliveryFee).toBe(2000);

  const order = (await checkout(body, `k-${Date.now()}`).expect(201)).body;
  expect(order.status).toBe('AWAITING_PAYMENT');
  expect(order.total).toBe(quote.total);
  expect(order.deliveryCode).toMatch(/^\d{4}$/);

  // Store can't see unpaid orders, and nobody but the system can confirm.
  const before = (await http.get(`/v1/merchant/stores/${storeId}/orders`).set('Authorization', `Bearer ${owner}`).expect(200)).body;
  expect(before.find((o: { id: string }) => o.id === order.id)).toBeUndefined();
  await http.post(`/v1/merchant/stores/${storeId}/orders/${order.id}/transition`).set('Authorization', `Bearer ${owner}`).send({ to: 'CONFIRMED' }).expect(400);

  const pay = (await http.post(`/v1/orders/${order.id}/pay`).set('Authorization', `Bearer ${customer}`).send({ method: 'MULTICAIXA_EXPRESS', phone: '923000001' }).expect(201)).body;
  const ref = pay.payment.providerReference;

  // Forged webhook is rejected.
  const forged = JSON.stringify({ eventId: 'x', reference: ref, status: 'CONFIRMED', amount: order.total });
  await http.post('/v1/payments/webhooks/sandbox').set('Content-Type', 'application/json').set(SIGNATURE_HEADER, sign(forged, 'wrong')).send(forged).expect(401);

  // Correctly signed webhook (sent as raw bytes, like a real provider) confirms the order.
  const real = JSON.stringify({ eventId: `evt-${Date.now()}`, reference: ref, status: 'CONFIRMED', amount: order.total });
  await http.post('/v1/payments/webhooks/sandbox').set('Content-Type', 'application/json').set(SIGNATURE_HEADER, sign(real, process.env.MCX_WEBHOOK_SECRET!)).send(real).expect(200);
  // Replay is a no-op.
  const dup = (await http.post('/v1/payments/webhooks/sandbox').set('Content-Type', 'application/json').set(SIGNATURE_HEADER, sign(real, process.env.MCX_WEBHOOK_SECRET!)).send(real).expect(200)).body;
  expect(dup.duplicate).toBe(true);

  let o = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`).expect(200)).body;
  expect(o.status).toBe('CONFIRMED');
  expect(o.payments[0].status).toBe('CONFIRMED');

  // Store view hides the delivery code.
  const storeView = (await http.get(`/v1/merchant/stores/${storeId}/orders/${order.id}`).set('Authorization', `Bearer ${owner}`).expect(200)).body;
  expect(storeView.deliveryCode).toBeUndefined();
  expect(storeView.giftMessage).toBe('Parabéns mãe!');

  for (const to of ['ACCEPTED', 'PREPARING', 'AWAITING_COURIER']) {
    await http.post(`/v1/merchant/stores/${storeId}/orders/${order.id}/transition`).set('Authorization', `Bearer ${owner}`).send({ to }).expect(201);
  }

  const couriers = (await http.get('/v1/admin/couriers').set('Authorization', `Bearer ${admin}`).expect(200)).body;
  const mateus = couriers.find((c: { phone: string }) => c.phone === '+244923000201');
  await http.post(`/v1/admin/orders/${order.id}/assign`).set('Authorization', `Bearer ${admin}`).send({ courierId: mateus.id }).expect(201);

  const mine = (await http.get('/v1/courier/deliveries').set('Authorization', `Bearer ${courier}`).expect(200)).body;
  expect(mine.some((d: { orderId: string }) => d.orderId === order.id)).toBe(true);
  for (const to of ['PICKED_UP', 'OUT_FOR_DELIVERY']) {
    await http.post(`/v1/courier/deliveries/${order.id}/transition`).set('Authorization', `Bearer ${courier}`).send({ to }).expect(201);
  }
  await http.post(`/v1/courier/deliveries/${order.id}/transition`).set('Authorization', `Bearer ${courier}`).send({ to: 'DELIVERED', code: order.deliveryCode === '0000' ? '1111' : '0000' }).expect(403);
  await http.post(`/v1/courier/deliveries/${order.id}/transition`).set('Authorization', `Bearer ${courier}`).send({ to: 'DELIVERED', code: order.deliveryCode }).expect(201);

  o = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`).expect(200)).body;
  expect(o.status).toBe('DELIVERED');
  expect(o.events.map((e: { to: string }) => e.to)).toEqual([
    'AWAITING_PAYMENT', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'AWAITING_COURIER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED',
  ]);
});

test('idempotent checkout returns the same order', async () => {
  const { product } = await firstProduct('pastelaria-kianda');
  const body = { storeId: product.store.id, fulfilment: 'PICKUP', items: [{ productId: product.id, variantId: product.variants[0].id, quantity: 1 }] };
  const key = `idem-${Date.now()}`;
  const a = (await checkout(body, key).expect(201)).body;
  const b = (await checkout(body, key).expect(201)).body;
  expect(b.id).toBe(a.id);
});

test('failed payment can be retried; cancel releases stock', async () => {
  const { product } = await firstProduct('pastelaria-kianda');
  const v = product.variants[0];
  const stockBefore = (await http.get(`/v1/merchant/stores/${storeId}/products`).set('Authorization', `Bearer ${employee}`).expect(200)).body
    .flatMap((p: { variants: { id: string; stock: number }[] }) => p.variants).find((x: { id: string }) => x.id === v.id).stock;
  const order = (await checkout({ storeId, fulfilment: 'PICKUP', items: [{ productId: product.id, variantId: v.id, quantity: 2 }] }).expect(201)).body;
  const pay = (await http.post(`/v1/orders/${order.id}/pay`).set('Authorization', `Bearer ${customer}`).send({ method: 'MULTICAIXA_EXPRESS', phone: '923000001' }).expect(201)).body;
  await http.post(`/v1/payments/sandbox/${pay.payment.providerReference}/simulate`).send({ status: 'FAILED' }).expect(201);
  let o = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`)).body;
  expect(o.status).toBe('AWAITING_PAYMENT');
  expect(o.payments[0].status).toBe('FAILED');

  await http.post(`/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${customer}`).expect(201);
  const stockAfter = (await http.get(`/v1/merchant/stores/${storeId}/products`).set('Authorization', `Bearer ${employee}`)).body
    .flatMap((p: { variants: { id: string; stock: number }[] }) => p.variants).find((x: { id: string }) => x.id === v.id).stock;
  expect(stockAfter).toBe(stockBefore);
});

test('amount mismatch never confirms an order', async () => {
  const { product } = await firstProduct('pastelaria-kianda');
  const order = (await checkout({ storeId, fulfilment: 'PICKUP', items: [{ productId: product.id, variantId: product.variants[0].id, quantity: 1 }] }).expect(201)).body;
  const pay = (await http.post(`/v1/orders/${order.id}/pay`).set('Authorization', `Bearer ${customer}`).send({ method: 'MULTICAIXA_EXPRESS', phone: '923000001' }).expect(201)).body;
  await http.post(`/v1/payments/sandbox/${pay.payment.providerReference}/simulate`).send({ status: 'CONFIRMED', amount: 1 }).expect(201);
  const o = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`)).body;
  expect(o.status).toBe('AWAITING_PAYMENT');
  expect(o.payments[0].status).toBe('FAILED');
});

test('store roles: employee handles orders, finance sees money only', async () => {
  await firstProduct('pastelaria-kianda');
  await http.get(`/v1/merchant/stores/${storeId}/orders`).set('Authorization', `Bearer ${employee}`).expect(200);
  await http.get(`/v1/merchant/stores/${storeId}/finance`).set('Authorization', `Bearer ${employee}`).expect(403);
  await http.post(`/v1/merchant/stores/${storeId}/products`).set('Authorization', `Bearer ${employee}`).send({}).expect(400);
  await http.get(`/v1/merchant/stores/${storeId}/finance`).set('Authorization', `Bearer ${finance}`).expect(200);
  await http.get(`/v1/merchant/stores/${storeId}/orders`).set('Authorization', `Bearer ${finance}`).expect(403);
  // Another store's owner can't see this store at all.
  await http.get(`/v1/merchant/stores/${storeId}/orders`).set('Authorization', `Bearer ${owner}`).expect(404);
  // Customers can't reach admin.
  await http.get('/v1/admin/metrics').set('Authorization', `Bearer ${customer}`).expect(403);
});

test('cash on delivery confirms immediately and marks paid on delivery', async () => {
  const { product } = await firstProduct('pastelaria-kianda');
  const order = (await checkout({ storeId, fulfilment: 'PICKUP', items: [{ productId: product.id, variantId: product.variants[0].id, quantity: 1 }] }).expect(201)).body;
  await http.post(`/v1/orders/${order.id}/pay`).set('Authorization', `Bearer ${customer}`).send({ method: 'CASH_ON_DELIVERY' }).expect(201);
  for (const to of ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP']) {
    await http.post(`/v1/merchant/stores/${storeId}/orders/${order.id}/transition`).set('Authorization', `Bearer ${employee}`).send({ to }).expect(201);
  }
  await http.post(`/v1/merchant/stores/${storeId}/orders/${order.id}/transition`).set('Authorization', `Bearer ${employee}`).send({ to: 'DELIVERED', code: order.deliveryCode }).expect(201);
  const o = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`)).body;
  expect(o.payments[0].status).toBe('CONFIRMED');
  const m = (await http.get('/v1/admin/metrics').set('Authorization', `Bearer ${admin}`).expect(200)).body;
  expect(m.deliveredOrders).toBeGreaterThan(0);
});

test('store chat: customers write to stores, no phone numbers in public store data', async () => {
  const stores = (await http.get('/v1/catalog/stores').expect(200)).body;
  expect(stores.every((s: object) => !('phone' in s) && !('nif' in s) && !('commissionBps' in s))).toBe(true);
  const { store } = await firstProduct('pastelaria-kianda');
  expect(store.phone).toBeUndefined();
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  const convo = (await http.post('/v1/chats').set(auth(customer)).send({ storeId: store.id, body: '  Olá, entregam no Kilamba?  ' }).expect(201)).body;
  expect(convo.messages.at(-1)).toMatchObject({ from: 'CUSTOMER', body: 'Olá, entregam no Kilamba?' });
  // The same thread is reused for the same store.
  const again = (await http.post('/v1/chats').set(auth(customer)).send({ storeId: store.id, body: 'E ao sábado?' }).expect(201)).body;
  expect(again.id).toBe(convo.id);

  // Staff who handle orders see it; finance staff and other customers can't.
  const inbox = (await http.get(`/v1/merchant/stores/${store.id}/chats`).set(auth(employee)).expect(200)).body;
  expect(inbox.find((c: { id: string }) => c.id === convo.id).unread).toBeGreaterThanOrEqual(2);
  await http.get(`/v1/merchant/stores/${store.id}/chats`).set(auth(finance)).expect(403);
  await http.get(`/v1/chats/${convo.id}`).set(auth(courier)).expect(404);
  await http.post(`/v1/chats/${convo.id}/messages`).set(auth(employee)).send({ body: 'x' }).expect(404);
  // Staff of another store can't read it either.
  await http.get(`/v1/merchant/stores/${store.id}/chats/${convo.id}`).set(auth(owner)).expect(404);

  await http.post(`/v1/merchant/stores/${store.id}/chats/${convo.id}/messages`).set(auth(employee)).send({ body: 'Sim, entregamos.' }).expect(201);
  expect((await http.get('/v1/chats/unread').set(auth(customer)).expect(200)).body.count).toBeGreaterThanOrEqual(1);
  const thread = (await http.get(`/v1/chats/${convo.id}`).set(auth(customer)).expect(200)).body;
  expect(thread.messages.at(-1)).toMatchObject({ from: 'STORE', body: 'Sim, entregamos.' });
  expect((await http.get('/v1/chats/unread').set(auth(customer)).expect(200)).body.count).toBe(0);

  // Order references must be the customer's own order with this store.
  await http.post(`/v1/chats/${convo.id}/messages`).set(auth(customer)).send({ body: 'Sobre isto', orderId: 'not-mine' }).expect(400);
  await http.post('/v1/chats').set(auth(customer)).send({ storeId: store.id, body: '' }).expect(400);
  await http.post(`/v1/merchant/stores/${store.id}/chats`).set(auth(employee)).send({ body: 'Olá' }).expect(400);
});

test('checkout keeps the map pin', async () => {
  const { product } = await firstProduct('flores-da-ilha');
  const base = {
    storeId, items: [{ productId: product.id, variantId: product.variants[0].id, quantity: 1 }],
    fulfilment: 'PLATFORM_DELIVERY', deliveryMunicipality: 'Talatona', deliveryAddress: 'Rua 1', isGift: false,
  };
  await checkout({ ...base, deliveryLat: 200, deliveryLng: 13.2 }).expect(400);
  const order = (await checkout({ ...base, deliveryLat: -8.9123, deliveryLng: 13.1834 }).expect(201)).body;
  const seen = (await http.get(`/v1/orders/${order.id}`).set('Authorization', `Bearer ${customer}`).expect(200)).body;
  expect([seen.deliveryLat, seen.deliveryLng]).toEqual([-8.9123, 13.1834]);
  expect(seen.store.phone).toBeUndefined();
});

test('delivery operators: admin adds and verifies them; only verified ones go online or get jobs', async () => {
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const phone = `+24493${String(Date.now()).slice(-7)}`;
  await http.post('/v1/admin/couriers').set(auth(customer)).send({ name: 'X', phone, vehicle: 'mota', password: 'segredo123' }).expect(403);
  await http.post('/v1/admin/couriers').set(auth(admin)).send({ name: 'Novo Estafeta', phone, vehicle: 'mota' }).expect(400);
  await http.post('/v1/admin/couriers').set(auth(admin)).send({ name: 'Dona', phone: '+244923000101', vehicle: 'mota' }).expect(400);
  const { id } = (await http.post('/v1/admin/couriers').set(auth(admin)).send({ name: 'Novo Estafeta', phone, vehicle: 'mota', password: 'segredo123' }).expect(201)).body;
  const token = (await http.post('/v1/auth/login').send({ phone, password: 'segredo123' }).expect(201)).body;
  expect(token.user).toMatchObject({ role: 'COURIER', courierProfile: { isVerified: true, isOnline: false } });
  await http.put('/v1/courier/availability').set(auth(token.token)).send({ isOnline: true }).expect(200);

  await http.patch(`/v1/admin/couriers/${id}`).set(auth(admin)).send({ isVerified: false }).expect(200);
  await http.put('/v1/courier/availability').set(auth(token.token)).send({ isOnline: true }).expect(400);
  const listed = (await http.get('/v1/admin/couriers?all=1').set(auth(admin)).expect(200)).body.find((c: { id: string }) => c.id === id);
  expect(listed.courierProfile).toMatchObject({ isVerified: false, isOnline: false });
  expect((await http.get('/v1/courier/deliveries').set(auth(token.token)).expect(200)).body).toEqual([]);
  await http.get('/v1/courier/deliveries').set(auth(customer)).expect(403);
});
