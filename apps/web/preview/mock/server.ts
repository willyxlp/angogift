/*
 * Preview only: an in-browser stand-in for the EntreLaços API so the real web app
 * runs as a static page. It follows the API's rules (order state machine, stock,
 * prices, coupons, store roles) using the same shared package, starts from the
 * seeded Luanda demo data, and keeps everything in this browser's localStorage.
 */
import { canTransition, computeTotals, orderStatusLabel, storeRoleCan, type StorePermission } from '@angogift/shared';
import seed from './db.json';

export const BASE = 'https://api.angogift.preview/v1';
const KEY = 'ag_preview_web_v1';
type A = any;

class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (s: number, m: string): never => { throw new HttpError(s, m); };
const now = () => new Date().toISOString();
let n = 0;
const cuid = (p = 'c') => `${p}${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const phoneNorm = (raw: string) => {
  const d = String(raw ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('244')) return '+' + d;
  if (d.length === 9) return '+244' + d;
  return '+' + d;
};

let db: A;
function fresh(): A {
  const s = JSON.parse(JSON.stringify(seed));
  // One demo conversation, so the store inbox and the customer's messages aren't empty.
  const ana = s.users.find((u: A) => u.phone === '+244923000001');
  const flores = s.stores.find((x: A) => x.slug === 'flores-da-ilha');
  const owner = s.members.find((x: A) => x.storeId === flores.id && x.role === 'OWNER');
  const t0 = Date.now() - 3 * 3600_000;
  const at = (min: number) => new Date(t0 + min * 60_000).toISOString();
  const conversations = [{ id: 'cv-demo', customerId: ana.id, storeId: flores.id, lastMessageAt: at(12), customerReadAt: at(1), storeReadAt: at(12), createdAt: at(0) }];
  const messages = [
    { id: 'msg-demo-1', conversationId: 'cv-demo', senderId: ana.id, from: 'CUSTOMER', body: 'Boa tarde! Conseguem fazer um ramo só com rosas brancas?', orderId: null, createdAt: at(0) },
    { id: 'msg-demo-2', conversationId: 'cv-demo', senderId: owner.userId, from: 'STORE', body: 'Boa tarde, Ana! Sim, conseguimos. Escolha o ramo de 12 rosas e escreva "brancas" nas notas da encomenda. 🌹', orderId: null, createdAt: at(12) },
  ];
  return { ...s, passwords: {}, orders: [], movements: [], notifications: [], audit: [], payments: [], conversations, messages };
}
export function load(): A {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { db = null; }
  if (!db) db = fresh();
  db.conversations ??= [];
  db.messages ??= [];
  return db;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked */ } }
export function reset() { db = fresh(); save(); }

// ---------- lookups ----------
const store = (id: string) => db.stores.find((s: A) => s.id === id);
const userById = (id: string) => db.users.find((u: A) => u.id === id);
const cat = (id: string) => db.categories.find((c: A) => c.id === id);
const variantsOf = (pid: string) => db.variants.filter((v: A) => v.productId === pid);
const isVisible = (p: A) => !p.isRemoved && store(p.storeId)?.status === 'APPROVED';
const zonesOfStore = (sid: string) => db.storeZones.filter((z: A) => z.storeId === sid).map((z: A) => ({ ...z, zone: db.zones.find((x: A) => x.id === z.zoneId) }));
const card = (p: A) => {
  const s = store(p.storeId); const c = cat(p.categoryId);
  return {
    id: p.id, name: p.name, price: p.price, compareAtPrice: p.compareAtPrice, images: p.images, prepTimeMins: p.prepTimeMins, isAvailable: p.isAvailable,
    store: { id: s.id, name: s.name, slug: s.slug, municipality: s.municipality },
    category: { slug: c.slug, namePt: c.namePt, nameEn: c.nameEn },
  };
};
const me = (u: A) => ({
  id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, locale: u.locale,
  memberships: db.members.filter((m: A) => m.userId === u.id).map((m: A) => {
    const s = store(m.storeId); return { role: m.role, store: { id: s.id, name: s.name, slug: s.slug, status: s.status } };
  }),
  courierProfile: u.courierProfile ? { vehicle: u.courierProfile.vehicle, plate: u.courierProfile.plate, isVerified: u.courierProfile.isVerified, isOnline: u.courierProfile.isOnline } : null,
});

function notify(userId: string, title: string, body: string, orderId?: string) {
  db.notifications.unshift({ id: cuid('n'), userId, title, body, orderId: orderId ?? null, readAt: null, createdAt: now() });
}
function audit(actorId: string | null, action: string, entityType: string, entityId: string, data?: A) {
  db.audit.push({ id: cuid('a'), actorId, action, entityType, entityId, data: data ?? null, createdAt: now() });
}
function upcomingOccasions() {
  const d = new Date(); const today = (d.getMonth() + 1) * 100 + d.getDate();
  const key = (o: A) => (!o.month || !o.day ? 10_000 : o.month * 100 + o.day >= today ? o.month * 100 + o.day - today : o.month * 100 + o.day - today + 1300);
  return [...db.occasions].sort((a, b) => key(a) - key(b));
}

// ---------- catalogue ----------
function search(q: Record<string, string>) {
  let items = db.products.filter(isVisible);
  if (q.ids) { const ids = q.ids.split(','); items = items.filter((p: A) => ids.includes(p.id)); }
  if (q.q) { const t = q.q.toLowerCase(); items = items.filter((p: A) => `${p.name} ${p.description} ${store(p.storeId).name}`.toLowerCase().includes(t)); }
  if (q.category) items = items.filter((p: A) => cat(p.categoryId).slug === q.category);
  if (q.occasion) { const o = db.occasions.find((x: A) => x.slug === q.occasion); items = items.filter((p: A) => o && db.productOccasions.some((po: A) => po.productId === p.id && po.occasionId === o.id)); }
  if (q.store) items = items.filter((p: A) => store(p.storeId).slug === q.store);
  if (q.municipality) items = items.filter((p: A) => store(p.storeId).municipality === q.municipality || zonesOfStore(p.storeId).some((z: A) => z.zone.municipality === q.municipality));
  if (q.minPrice) items = items.filter((p: A) => p.price >= +q.minPrice);
  if (q.maxPrice) items = items.filter((p: A) => p.price <= +q.maxPrice);
  const sorts: Record<string, (a: A, b: A) => number> = {
    relevance: (a, b) => +b.isFeatured - +a.isFeatured || b.popularity - a.popularity,
    popular: (a, b) => b.popularity - a.popularity,
    price_asc: (a, b) => a.price - b.price, price_desc: (a, b) => b.price - a.price,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt), fastest: (a, b) => a.prepTimeMins - b.prepTimeMins,
  };
  const s = sorts[q.sort ?? 'relevance'] ?? sorts.relevance;
  items.sort((a: A, b: A) => +b.isAvailable - +a.isAvailable || s(a, b));
  const page = +(q.page ?? 1), pageSize = +(q.pageSize ?? 20);
  return { items: items.slice((page - 1) * pageSize, page * pageSize).map(card), total: items.length, page, pageSize };
}

// ---------- orders ----------
function price(dto: A, strict: boolean) {
  const s = db.stores.find((x: A) => x.id === dto.storeId && x.status === 'APPROVED') ?? fail(404, 'Loja indisponível');
  const offered: A = { PICKUP: s.offersPickup, STORE_DELIVERY: s.offersStoreDelivery, PLATFORM_DELIVERY: s.offersPlatformDelivery };
  if (!offered[dto.fulfilment]) fail(400, 'Esta loja não oferece esse tipo de entrega');
  if (dto.fulfilment !== 'PICKUP' && (!dto.deliveryMunicipality || (strict && !dto.deliveryAddress))) fail(400, 'Indique a morada de entrega');
  if (strict && dto.isGift && dto.fulfilment !== 'PICKUP' && (!dto.recipientName || !dto.recipientPhone)) fail(400, 'Indique o nome e telefone de quem recebe o presente');
  let maxPrep = 0;
  const lines = (dto.items ?? []).map((it: A) => {
    const p = db.products.find((x: A) => x.id === it.productId && x.storeId === s.id && !x.isRemoved);
    if (!p || !p.isAvailable) fail(400, 'Um dos produtos já não está disponível');
    const vs = variantsOf(p.id);
    const v = it.variantId ? vs.find((x: A) => x.id === it.variantId) : vs.length === 1 ? vs[0] : undefined;
    if (!v) fail(400, `Escolha uma opção para "${p.name}"`);
    maxPrep = Math.max(maxPrep, p.prepTimeMins);
    return { productId: p.id, variantId: v.id, name: p.name, variantName: vs.length > 1 ? v.name : null, unitPrice: p.price + v.priceDelta, quantity: it.quantity, personalization: it.personalization ?? null };
  });
  if (!lines.length) fail(400, 'O carrinho está vazio');
  const subtotal = lines.reduce((t: number, l: A) => t + l.unitPrice * l.quantity, 0);
  if (subtotal < s.minOrderValue) fail(400, `Valor mínimo de encomenda: ${s.minOrderValue} Kz`);
  let deliveryFee = 0, etaMins = maxPrep;
  if (dto.fulfilment === 'PLATFORM_DELIVERY') {
    const z = zonesOfStore(s.id).map((x: A) => x.zone).find((x: A) => x.municipality === dto.deliveryMunicipality && x.isActive);
    if (!z) fail(400, 'Ainda não entregamos nesta zona a partir desta loja');
    deliveryFee = z.fee; etaMins += z.etaMins;
  } else if (dto.fulfilment === 'STORE_DELIVERY') deliveryFee = s.storeDeliveryFee;
  let discount = 0, couponCode: string | null = null;
  if (dto.couponCode) {
    const c = db.coupons.find((x: A) => x.code === String(dto.couponCode).trim().toUpperCase() && x.isActive && (!x.storeId || x.storeId === s.id));
    const ok = c && (!c.expiresAt || c.expiresAt > now()) && (c.maxUses == null || c.uses < c.maxUses);
    if (!ok) fail(400, 'Código promocional inválido ou expirado');
    if (subtotal < c.minSubtotal) fail(400, `Este código exige um mínimo de ${c.minSubtotal} Kz`);
    discount = c.percentOff ? Math.round((subtotal * c.percentOff) / 100) : c.amountOff ?? 0;
    couponCode = c.code;
  }
  if (dto.giftWrap && s.giftWrapFee == null) fail(400, 'Esta loja não oferece embrulho');
  const commissionBps = s.commissionBps ?? 1000;
  const totals = computeTotals({ subtotal, discount, deliveryFee, giftWrapFee: dto.giftWrap ? s.giftWrapFee ?? 0 : 0, commissionBps, storeKeepsDeliveryFee: dto.fulfilment === 'STORE_DELIVERY' });
  return { s, lines, totals, commissionBps, couponCode, etaMins };
}

function detail(o: A) {
  const s = store(o.storeId);
  const d = o.delivery && { ...o.delivery, courier: o.delivery.courierId ? (({ id, name, phone }) => ({ id, name, phone }))(userById(o.delivery.courierId)) : null };
  return {
    ...o, delivery: d,
    store: { id: s.id, name: s.name, slug: s.slug, address: s.address, municipality: s.municipality },
    payments: db.payments.filter((p: A) => p.orderId === o.id).sort((a: A, b: A) => b.createdAt.localeCompare(a.createdAt))
      .map(({ id, method, status, amount, providerReference, createdAt, confirmedAt, phone, failureReason }: A) => ({ id, method, status, amount, providerReference, createdAt, confirmedAt, phone, failureReason })),
  };
}
const merchantView = (o: A) => {
  const { deliveryCode: _c, idempotencyKey: _k, customerId, ...rest } = detail(o);
  const c = userById(customerId);
  return {
    ...rest, customer: { name: c.name, phone: c.phone },
    payments: rest.payments.map(({ method, status, amount }: A) => ({ method, status, amount })),
    delivery: o.delivery ? { courier: rest.delivery.courier && { name: rest.delivery.courier.name, phone: rest.delivery.courier.phone }, assignedAt: o.delivery.assignedAt, pickedUpAt: o.delivery.pickedUpAt } : null,
  };
};

function transition(id: string, to: string, actor: { type: A; userId?: string }, opts: { note?: string; code?: string } = {}) {
  const o = db.orders.find((x: A) => x.id === id) ?? fail(404, 'Encomenda não encontrada');
  const L = orderStatusLabel.pt as A;
  if (!canTransition(o.status, to as A, actor.type, o.fulfilment)) fail(400, `Não é possível passar de "${L[o.status]}" para "${L[to]}"`);
  if (to === 'DELIVERED' && actor.type !== 'ADMIN' && o.status !== 'DISPUTED' && opts.code !== o.deliveryCode) fail(403, 'Código de entrega incorreto');
  if (to === 'REJECTED' && !opts.note) fail(400, 'Indique o motivo da recusa');
  const from = o.status;
  o.status = to; o.updatedAt = now();
  if (to === 'REJECTED') o.rejectReason = opts.note;
  o.events.push({ id: cuid('e'), orderId: id, from, to, actorType: actor.type, actorId: actor.userId ?? null, note: opts.note ?? null, createdAt: now() });
  audit(actor.userId ?? null, 'order.status', 'Order', id, { from, to, note: opts.note ?? null });
  if (to === 'CANCELLED' || to === 'REJECTED') {
    for (const it of o.items) {
      const v = db.variants.find((x: A) => x.id === it.variantId); if (v) v.stock += it.quantity;
      db.movements.unshift({ id: cuid('m'), variantId: it.variantId, delta: it.quantity, reason: 'ORDER_RELEASED', orderId: id, actorId: actor.userId ?? null, note: null, createdAt: now() });
    }
    for (const p of db.payments.filter((x: A) => x.orderId === id)) {
      if (p.status === 'PENDING') p.status = 'CANCELLED';
      else if (p.status === 'CONFIRMED' && p.method !== 'CASH_ON_DELIVERY') { p.status = 'REFUNDED'; p.refundedAmount = p.amount; }
    }
  }
  if (to === 'DELIVERED') {
    if (o.delivery) o.delivery.deliveredAt = now();
    for (const p of db.payments.filter((x: A) => x.orderId === id && x.method === 'CASH_ON_DELIVERY' && x.status === 'PENDING')) { p.status = 'CONFIRMED'; p.confirmedAt = now(); }
    for (const it of o.items) { const p = db.products.find((x: A) => x.id === it.productId); if (p) p.popularity += it.quantity; }
  }
  if (to === 'PICKED_UP' && o.delivery) o.delivery.pickedUpAt = now();
  notify(o.customerId, `Encomenda ${o.number}`, L[to], id);
  if (to === 'CONFIRMED' || to === 'CANCELLED') {
    for (const m of db.members.filter((x: A) => x.storeId === o.storeId && ['OWNER', 'MANAGER', 'EMPLOYEE'].includes(x.role)))
      notify(m.userId, to === 'CONFIRMED' ? `Nova encomenda ${o.number}` : `Encomenda ${o.number} cancelada`, L[to], id);
  }
  return detail(o);
}

function access(u: A, storeId: string, perm: StorePermission) {
  if (u.role === 'ADMIN') return { role: 'ADMIN' };
  const m = db.members.find((x: A) => x.storeId === storeId && x.userId === u.id) ?? fail(404, 'Loja não encontrada');
  if (!storeRoleCan(m.role, perm)) fail(403, 'O seu perfil não permite esta ação');
  return m;
}

const productFull = (p: A) => ({
  ...p, variants: variantsOf(p.id), category: cat(p.categoryId),
  occasions: db.productOccasions.filter((x: A) => x.productId === p.id),
});

async function imageToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } catch { return fail(400, 'Use uma imagem JPG, PNG ou WebP'); } finally { URL.revokeObjectURL(url); }
}

// ---------- router ----------
/** What customers may see about a store: no phone (they use the chat), tax number or commission. */
const publicStore = ({ phone: _p, nif: _n, commissionBps: _c, ...s }: A) => s;

// ---- maps: the real app asks OpenStreetMap (Nominatim); the preview fakes it with district centres ----
const CENTRES: Record<string, [number, number]> = {
  Ingombota: [-8.8147, 13.2302], Maianga: [-8.8339, 13.2366], Sambizanga: [-8.8003, 13.2567], Rangel: [-8.8308, 13.2625],
  Cazenga: [-8.8283, 13.2958], 'Kilamba Kiaxi': [-8.8889, 13.2611], Talatona: [-8.9167, 13.1833], Belas: [-8.9833, 13.15],
  Camama: [-8.9333, 13.2417], Kilamba: [-8.9989, 13.2733], Viana: [-8.9035, 13.3742], Cacuaco: [-8.7767, 13.3708],
};
const STREETS = ['Rua Rainha Ginga', 'Av. 4 de Fevereiro', 'Rua Amílcar Cabral', 'Rua Direita', 'Av. Deolinda Rodrigues', 'Rua da Missão', 'Via Expressa'];
function nearest(lat: number, lng: number) {
  let best = 'Ingombota', d = Infinity;
  for (const [k, [a, b]] of Object.entries(CENTRES)) { const x = (a - lat) ** 2 + (b - lng) ** 2; if (x < d) { d = x; best = k; } }
  return best;
}
declare const __REAL_GEO__: boolean;
// On GitHub Pages the demo asks OpenStreetMap's Nominatim directly (one request a second, cached),
// like the real API does. Anything that fails falls back to the stand-in above.
const geoCache = new Map<string, unknown>();
let geoQueue: Promise<unknown> = Promise.resolve();
const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function nominatim(path: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'pt', ...params });
  const key = `${path}?${qs}`;
  if (geoCache.has(key)) return Promise.resolve(geoCache.get(key));
  const run = geoQueue.then(async () => {
    const res = await fetch(`https://nominatim.openstreetmap.org/${key}`);
    if (!res.ok) throw new Error(`geocoder ${res.status}`);
    const data = await res.json();
    geoCache.set(key, data);
    return data;
  });
  geoQueue = run.catch(() => null).then(() => new Promise((r) => setTimeout(r, 1100)));
  return run;
}
function toPlace(r: A) {
  const a = r.address ?? {};
  const zones = db.zones.map((z: A) => z.municipality as string);
  let municipality: string | null = null;
  for (const c of [a.municipality, a.city_district, a.county, a.town, a.city, a.suburb, a.village].filter(Boolean).map(String)) {
    municipality = zones.find((z: string) => norm(z) === norm(c)) ?? zones.find((z: string) => norm(c).includes(norm(z)) || norm(z).includes(norm(c))) ?? null;
    if (municipality) break;
  }
  return {
    lat: Number(r.lat), lng: Number(r.lon), label: String(r.display_name ?? '').split(',').slice(0, 4).join(',').trim(),
    street: [a.road ?? a.pedestrian ?? a.footway, a.house_number].filter(Boolean).join(', ') || null,
    neighbourhood: a.neighbourhood ?? a.suburb ?? a.quarter ?? null, municipality, province: a.state ?? null,
  };
}

function fakePlace(lat: number, lng: number, municipality = nearest(lat, lng)) {
  const street = STREETS[Math.abs(Math.round(lat * 1000 + lng * 1000)) % STREETS.length];
  return { lat, lng, label: `${street}, ${municipality}, Luanda`, street, neighbourhood: null, municipality, province: 'Luanda' };
}

// ---- chat ----
function chatMessages(cid: string) {
  return db.messages.filter((x: A) => x.conversationId === cid).sort((a: A, b: A) => a.createdAt.localeCompare(b.createdAt)).map((x: A) => ({
    ...x, sender: { name: userById(x.senderId)?.name }, orderNumber: x.orderId ? db.orders.find((o: A) => o.id === x.orderId)?.number ?? null : null,
  }));
}
function unreadIn(c: A, side: 'CUSTOMER' | 'STORE') {
  const readAt = side === 'CUSTOMER' ? c.customerReadAt : c.storeReadAt;
  return db.messages.filter((x: A) => x.conversationId === c.id && x.from !== side && (!readAt || x.createdAt > readAt)).length;
}
function lastOf(cid: string) {
  const ms = db.messages.filter((x: A) => x.conversationId === cid);
  const l = ms[ms.length - 1];
  return l ? { body: l.body, from: l.from, createdAt: l.createdAt } : null;
}
function postMessage(c: A, senderId: string, from: 'CUSTOMER' | 'STORE', text: string, orderId?: string) {
  const body = String(text ?? '').trim();
  if (!body) fail(400, 'Escreva uma mensagem');
  if (body.length > 1000) fail(400, 'body must be shorter than or equal to 1000 characters');
  if (orderId && !db.orders.some((o: A) => o.id === orderId && o.customerId === c.customerId && o.storeId === c.storeId)) fail(400, 'Encomenda não encontrada');
  const msg = { id: cuid('msg'), conversationId: c.id, senderId, from, body, orderId: orderId || null, createdAt: now() };
  db.messages.push(msg);
  c.lastMessageAt = msg.createdAt;
  if (from === 'CUSTOMER') c.customerReadAt = msg.createdAt; else c.storeReadAt = msg.createdAt;
  const preview = body.length > 80 ? body.slice(0, 77) + '…' : body;
  if (from === 'CUSTOMER') db.members.filter((x: A) => x.storeId === c.storeId && x.role !== 'FINANCE').forEach((x: A) => notify(x.userId, `Mensagem de ${userById(c.customerId).name}`, preview, orderId));
  else notify(c.customerId, `Mensagem de ${store(c.storeId).name}`, preview, orderId);
  return msg;
}
const storeCardOf = (sid: string) => { const s = store(sid); return { id: s.id, name: s.name, slug: s.slug, logoUrl: s.logoUrl }; };
const byRecent = (a: A, b: A) => b.lastMessageAt.localeCompare(a.lastMessageAt);

export async function handle(method: string, path: string, q: Record<string, string>, body: A, headers: Record<string, string>) {
  load();
  const tok = (headers.Authorization ?? headers.authorization ?? '').replace('Bearer ', '');
  const u = tok.startsWith('preview-') ? userById(tok.slice(8)) : null;
  const need = () => (u && !u.isSuspended ? u : fail(401, 'Sessão inválida ou expirada'));
  const admin = () => (need().role === 'ADMIN' ? u : fail(403, 'Sem permissão'));
  const r = `${method} ${path}`;
  let m: RegExpMatchArray | null;

  if (r === 'GET /config') return { imageUploads: true, sandboxPayments: true };

  // auth
  if (r === 'POST /auth/login') {
    const user = db.users.find((x: A) => x.phone === phoneNorm(body.phone));
    const pw = user && (db.passwords[user.id] ?? 'angogift123');
    if (!user || body.password !== pw || user.isSuspended) fail(401, 'Telefone ou palavra-passe incorretos');
    return { token: 'preview-' + user.id, user: me(user) };
  }
  if (r === 'POST /auth/register') {
    if (!body.name || body.name.trim().length < 2) fail(400, 'name must be longer than or equal to 2 characters');
    if (!/^\+?[\d\s]{9,15}$/.test(body.phone ?? '')) fail(400, 'Número de telefone inválido');
    if (!body.password || body.password.length < 8) fail(400, 'A palavra-passe deve ter pelo menos 8 caracteres');
    const phone = phoneNorm(body.phone);
    if (db.users.some((x: A) => x.phone === phone || (body.email && x.email === body.email.toLowerCase()))) fail(409, 'Já existe uma conta com este telefone ou email');
    const nu = { id: cuid('u'), name: body.name.trim(), phone, email: body.email?.toLowerCase() ?? null, role: 'CUSTOMER', locale: body.locale ?? 'pt', isSuspended: false, createdAt: now(), courierProfile: null };
    db.users.push(nu); db.passwords[nu.id] = body.password;
    return { token: 'preview-' + nu.id, user: me(nu) };
  }
  if (r === 'GET /auth/me') return me(need());

  // catalogue
  if (r === 'GET /catalog/home') {
    const mu = q.municipality;
    const approved = db.stores.filter((s: A) => s.status === 'APPROVED');
    const vis = db.products.filter((p: A) => isVisible(p) && p.isAvailable);
    return {
      banners: db.banners.filter((b: A) => b.isActive), categories: db.categories, occasions: upcomingOccasions(),
      popular: [...vis].sort((a, b) => b.popularity - a.popularity).slice(0, 10).map(card),
      featuredStores: approved.filter((s: A) => s.isFeatured).slice(0, 8),
      recommended: vis.filter((p: A) => p.isFeatured).slice(0, 10).map(card),
      nearbyStores: mu ? approved.filter((s: A) => s.municipality === mu || zonesOfStore(s.id).some((z: A) => z.zone.municipality === mu)).slice(0, 10) : [],
    };
  }
  if (r === 'GET /catalog/categories') return db.categories;
  if (r === 'GET /catalog/occasions') return upcomingOccasions();
  if (r === 'GET /catalog/zones') return db.zones.filter((z: A) => z.isActive);
  if (r === 'GET /catalog/products') return search(q);
  if ((m = path.match(/^\/catalog\/products\/([^/]+)$/))) {
    const p = db.products.find((x: A) => x.id === m![1] && isVisible(x)) ?? fail(404, 'Produto não encontrado');
    const s = store(p.storeId);
    return {
      ...p, variants: variantsOf(p.id).map(({ stock, ...v }: A) => ({ id: v.id, name: v.name, priceDelta: v.priceDelta, inStock: stock > 0 })),
      store: { id: s.id, name: s.name, slug: s.slug, municipality: s.municipality, logoUrl: s.logoUrl, giftWrapFee: s.giftWrapFee, offersPickup: s.offersPickup, offersStoreDelivery: s.offersStoreDelivery, offersPlatformDelivery: s.offersPlatformDelivery },
      category: cat(p.categoryId),
      occasions: db.productOccasions.filter((x: A) => x.productId === p.id).map((x: A) => db.occasions.find((o: A) => o.id === x.occasionId)),
      isFavorite: !!u && db.favorites.some((f: A) => f.userId === u.id && f.productId === p.id),
    };
  }
  if (r === 'GET /catalog/stores') return db.stores.filter((s: A) => s.status === 'APPROVED').sort((a: A, b: A) => +b.isFeatured - +a.isFeatured || a.name.localeCompare(b.name)).map(publicStore);
  if ((m = path.match(/^\/catalog\/stores\/([^/]+)$/))) {
    const s = db.stores.find((x: A) => x.slug === m![1] && x.status === 'APPROVED') ?? fail(404, 'Loja não encontrada');
    return { ...publicStore(s), products: db.products.filter((p: A) => p.storeId === s.id && !p.isRemoved).sort((a: A, b: A) => b.popularity - a.popularity).map(card) };
  }

  // maps
  if (r === 'GET /geo/reverse') {
    need();
    const lat = +q.lat, lng = +q.lng;
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) fail(400, 'Coordenadas inválidas');
    if (__REAL_GEO__) {
      try {
        const r: A = await nominatim('reverse', { lat: lat.toFixed(6), lon: lng.toFixed(6), zoom: '18' });
        if (r && !r.error) return toPlace(r);
      } catch { /* fall back to the stand-in */ }
    }
    return fakePlace(lat, lng);
  }
  if (r === 'GET /geo/search') {
    need();
    const t = (q.q ?? '').trim().toLowerCase();
    if (t.length < 3) fail(400, 'Escreva pelo menos 3 letras');
    if (__REAL_GEO__) {
      try {
        const rows: A = await nominatim('search', { q: q.q.trim(), countrycodes: 'ao', limit: '5', viewbox: '12.9,-8.6,13.6,-9.3' });
        if (Array.isArray(rows) && rows.length) return rows.map(toPlace);
      } catch { /* fall back to the stand-in */ }
    }
    const zones = Object.keys(CENTRES).filter((k) => k.toLowerCase().includes(t));
    const streets = STREETS.filter((x) => x.toLowerCase().includes(t));
    return [
      ...zones.map((k) => ({ ...fakePlace(...CENTRES[k], k), street: null, label: `${k}, Luanda` })),
      ...streets.map((x) => ({ ...fakePlace(...CENTRES.Ingombota), street: x, label: `${x}, Ingombota, Luanda` })),
    ].slice(0, 5);
  }

  // chat, customer side
  if (path.startsWith('/chats')) {
    const c = need();
    if (r === 'GET /chats') return db.conversations.filter((x: A) => x.customerId === c.id).sort(byRecent)
      .map((x: A) => ({ ...x, store: storeCardOf(x.storeId), last: lastOf(x.id), unread: unreadIn(x, 'CUSTOMER') }));
    if (r === 'GET /chats/unread') return { count: db.conversations.filter((x: A) => x.customerId === c.id).reduce((n: number, x: A) => n + unreadIn(x, 'CUSTOMER'), 0) };
    const thread = (x: A) => { x.customerReadAt = now(); return { ...x, store: storeCardOf(x.storeId), messages: chatMessages(x.id) }; };
    if (r === 'POST /chats') {
      const s = db.stores.find((x: A) => x.id === body.storeId && x.status === 'APPROVED') ?? fail(404, 'Loja não encontrada');
      let x = db.conversations.find((y: A) => y.customerId === c.id && y.storeId === s.id);
      if (!x) { x = { id: cuid('cv'), customerId: c.id, storeId: s.id, lastMessageAt: now(), customerReadAt: null, storeReadAt: null, createdAt: now() }; db.conversations.push(x); }
      postMessage(x, c.id, 'CUSTOMER', body.body, body.orderId);
      return thread(x);
    }
    if ((m = path.match(/^\/chats\/([^/]+)(\/messages)?$/))) {
      const x = db.conversations.find((y: A) => y.id === m![1] && y.customerId === c.id) ?? fail(404, 'Conversa não encontrada');
      if (m[2] && method === 'POST') return postMessage(x, c.id, 'CUSTOMER', body.body, body.orderId);
      return thread(x);
    }
  }

  // account
  if (path.startsWith('/me')) {
    const me_ = need();
    if (r === 'PATCH /me') { if (body.name) me_.name = body.name; if (body.locale) me_.locale = body.locale; return { id: me_.id, name: me_.name, locale: me_.locale }; }
    if (r === 'GET /me/addresses') return db.addresses.filter((a: A) => a.userId === me_.id).sort((a: A, b: A) => +b.isDefault - +a.isDefault);
    if (r === 'POST /me/addresses') {
      if (!body.street || body.street.length < 3) fail(400, 'street must be longer than or equal to 3 characters');
      const mine = db.addresses.filter((a: A) => a.userId === me_.id);
      const isDefault = !!body.isDefault || !mine.length;
      if (isDefault) mine.forEach((a: A) => (a.isDefault = false));
      const a = { id: cuid('a'), userId: me_.id, province: 'Luanda', neighbourhood: null, reference: null, lat: null, lng: null, ...body, isDefault, createdAt: now() };
      db.addresses.push(a); return a;
    }
    if ((m = path.match(/^\/me\/addresses\/(.+)$/))) { db.addresses = db.addresses.filter((a: A) => !(a.id === m![1] && a.userId === me_.id)); return { ok: true }; }
    if (r === 'GET /me/favorites') return db.favorites.filter((f: A) => f.userId === me_.id).map((f: A) => {
      const p = db.products.find((x: A) => x.id === f.productId);
      return p && !p.isRemoved && { ...f, product: { id: p.id, name: p.name, price: p.price, images: p.images, store: { name: store(p.storeId).name } } };
    }).filter(Boolean);
    if ((m = path.match(/^\/me\/favorites\/(.+)$/))) {
      db.favorites = db.favorites.filter((f: A) => !(f.userId === me_.id && f.productId === m![1]));
      if (method === 'PUT') db.favorites.unshift({ id: cuid('f'), userId: me_.id, productId: m[1], createdAt: now() });
      return { ok: true };
    }
    if (r === 'GET /me/important-dates') return db.dates.filter((d: A) => d.userId === me_.id).sort((a: A, b: A) => a.month - b.month || a.day - b.day);
    if (r === 'POST /me/important-dates') {
      if (!body.label || !(body.month >= 1 && body.month <= 12) || !(body.day >= 1 && body.day <= 31)) fail(400, 'Verifique o nome, o dia e o mês');
      const d = { id: cuid('d'), userId: me_.id, recipientName: null, ...body, createdAt: now() }; db.dates.push(d); return d;
    }
    if ((m = path.match(/^\/me\/important-dates\/(.+)$/))) { db.dates = db.dates.filter((d: A) => !(d.id === m![1] && d.userId === me_.id)); return { ok: true }; }
    if (r === 'GET /me/notifications') return db.notifications.filter((x: A) => x.userId === me_.id).slice(0, 50);
    if (r === 'POST /me/notifications/read') { db.notifications.forEach((x: A) => { if (x.userId === me_.id && !x.readAt) x.readAt = now(); }); return { ok: true }; }
  }

  // orders & payments
  if (r === 'GET /payments/methods') return ['MULTICAIXA_EXPRESS', 'CASH_ON_DELIVERY'];
  if (r === 'POST /orders/quote') { need(); const p = price(body, false); return { ...p.totals, lines: p.lines.map(({ variantId: _v, ...l }: A) => l), deliveryEtaMins: p.etaMins }; }
  if (r === 'POST /orders') {
    const c = need();
    const key = headers['Idempotency-Key'];
    const existing = key && db.orders.find((o: A) => o.idempotencyKey === key && o.customerId === c.id);
    if (existing) return detail(existing);
    if (body.scheduledFor && new Date(body.scheduledFor) < new Date()) fail(400, 'A data agendada já passou');
    const p = price(body, true);
    for (const l of p.lines) {
      const v = db.variants.find((x: A) => x.id === l.variantId);
      if (v.stock < l.quantity) fail(409, `Stock insuficiente para "${l.name}"`);
    }
    const id = cuid('o');
    for (const l of p.lines) {
      db.variants.find((x: A) => x.id === l.variantId).stock -= l.quantity;
      db.movements.unshift({ id: cuid('m'), variantId: l.variantId, delta: -l.quantity, reason: 'ORDER_RESERVED', orderId: id, actorId: c.id, note: null, createdAt: now() });
    }
    if (p.couponCode) db.coupons.find((x: A) => x.code === p.couponCode).uses++;
    const pick = body.fulfilment === 'PICKUP';
    const o = {
      id, number: 'AG-' + Math.random().toString(36).slice(2, 8).toUpperCase(), customerId: c.id, storeId: p.s.id, status: 'AWAITING_PAYMENT', fulfilment: body.fulfilment,
      deliveryMunicipality: pick ? null : body.deliveryMunicipality, deliveryLat: pick ? null : body.deliveryLat ?? null, deliveryLng: pick ? null : body.deliveryLng ?? null, deliveryAddress: pick ? null : body.deliveryAddress ?? null, deliveryReference: body.deliveryReference ?? null,
      recipientName: body.recipientName ?? null, recipientPhone: body.recipientPhone ?? null, scheduledFor: body.scheduledFor ? new Date(body.scheduledFor).toISOString() : null, windowLabel: body.windowLabel ?? null,
      isGift: !!body.isGift, giftMessage: body.giftMessage ?? null, hideSender: !!body.hideSender, giftWrap: !!body.giftWrap, notes: body.notes ?? null,
      ...p.totals, commissionBps: p.commissionBps, couponCode: p.couponCode, deliveryCode: String(Math.floor(1000 + Math.random() * 9000)), rejectReason: null,
      idempotencyKey: key ?? null, createdAt: now(), updatedAt: now(),
      items: p.lines.map((l: A) => ({ id: cuid('i'), orderId: id, ...l })),
      events: [{ id: cuid('e'), orderId: id, from: null, to: 'AWAITING_PAYMENT', actorId: c.id, actorType: 'CUSTOMER', note: null, createdAt: now() }],
      delivery: body.fulfilment === 'PLATFORM_DELIVERY' ? { id: cuid('dl'), orderId: id, courierId: null, fee: p.totals.deliveryFee, courierPay: 0, assignedAt: null, pickedUpAt: null, deliveredAt: null, proofNote: null } : null,
    };
    db.orders.unshift(o);
    return detail(o);
  }
  if (r === 'GET /orders') {
    const c = need();
    return db.orders.filter((o: A) => o.customerId === c.id).map((o: A) => ({ ...o, store: { name: store(o.storeId).name }, items: o.items.map((i: A) => ({ name: i.name, quantity: i.quantity })) }));
  }
  if ((m = path.match(/^\/orders\/([^/]+)(?:\/(pay|cancel|dispute))?$/))) {
    const c = need();
    const o = db.orders.find((x: A) => x.id === m![1] && x.customerId === c.id) ?? fail(404, 'Encomenda não encontrada');
    if (!m[2]) return detail(o);
    if (m[2] === 'cancel') return transition(o.id, 'CANCELLED', { type: 'CUSTOMER', userId: c.id }, { note: 'Cancelado pelo cliente' });
    if (m[2] === 'dispute') return transition(o.id, 'DISPUTED', { type: 'CUSTOMER', userId: c.id }, { note: body.note });
    if (o.status !== 'AWAITING_PAYMENT') fail(400, 'Esta encomenda já não aguarda pagamento');
    const mine = db.payments.filter((x: A) => x.orderId === o.id);
    const pending = mine.find((x: A) => x.status === 'PENDING' && x.method === body.method);
    if (pending) return { payment: pending, instructions: 'Já existe um pagamento pendente. Aprove-o no seu telefone.' };
    if (body.method === 'MULTICAIXA_EXPRESS' && !/^\+?[\d\s]{9,15}$/.test(body.phone ?? '')) fail(400, 'Número Multicaixa Express inválido');
    const cod = body.method === 'CASH_ON_DELIVERY';
    const pay = { id: cuid('p'), orderId: o.id, method: body.method, provider: cod ? 'cash' : 'sandbox', status: 'PENDING', amount: o.total, refundedAmount: 0,
      providerReference: (cod ? 'COD-' : 'SBX-') + cuid(''), phone: body.phone ? phoneNorm(body.phone) : null, failureReason: null, confirmedAt: null, createdAt: now(), updatedAt: now() };
    db.payments.push(pay);
    if (cod) transition(o.id, 'CONFIRMED', { type: 'SYSTEM' }, { note: 'Pagamento: CASH_ON_DELIVERY' });
    return { payment: pay, instructions: cod ? 'Pague ao estafeta na entrega.' : 'Abra a app Multicaixa Express e aprove o pagamento.' };
  }
  if ((m = path.match(/^\/payments\/sandbox\/([^/]+)\/simulate$/))) {
    const p = db.payments.find((x: A) => x.providerReference === m![1]) ?? fail(404, 'Referência desconhecida');
    if (p.status !== 'PENDING') return { ok: true, duplicate: true };
    if (body.status === 'CONFIRMED') {
      p.status = 'CONFIRMED'; p.confirmedAt = now();
      const o = db.orders.find((x: A) => x.id === p.orderId);
      if (o.status === 'AWAITING_PAYMENT') transition(o.id, 'CONFIRMED', { type: 'SYSTEM' }, { note: 'Pagamento confirmado pelo fornecedor' });
    } else { p.status = 'FAILED'; p.failureReason = 'Recusado pelo cliente'; }
    return { ok: true };
  }
  if ((m = path.match(/^\/payments\/([^/]+)\/refresh$/))) { need(); return db.payments.find((x: A) => x.id === m![1]) ?? fail(404, 'Pagamento não encontrado'); }

  // uploads (kept in this browser as small data: images)
  if ((m = path.match(/^\/uploads\/stores\/([^/]+)\/images$/))) {
    access(need(), m[1], 'manageProducts');
    const file = body instanceof FormData ? (body.get('file') as File | null) : null;
    if (!file) fail(400, 'Escolha uma imagem');
    if (!/^image\/(jpeg|png|webp)$/.test(file!.type)) fail(400, 'Use uma imagem JPG, PNG ou WebP');
    if (file!.size > 5 * 1024 * 1024) fail(413, 'A imagem deve ter no máximo 5 MB');
    return { url: await imageToDataUrl(file!) };
  }

  // delivery operators
  if (path.startsWith('/courier')) {
    const c = need();
    if (c.role !== 'COURIER' && c.role !== 'ADMIN') fail(403, 'Sem permissão');
    if (r === 'PUT /courier/availability') {
      const p = c.courierProfile ?? fail(404, 'Perfil de estafeta não encontrado');
      if (body.isOnline && !p.isVerified) fail(400, 'A sua conta ainda não foi verificada pela EntreLaços');
      p.isOnline = !!body.isOnline; return { ...p, userId: c.id };
    }
    const view = (o: A) => {
      const s = store(o.storeId), cu = userById(o.customerId);
      const order = {
        id: o.id, number: o.number, status: o.status, fulfilment: o.fulfilment, scheduledFor: o.scheduledFor, windowLabel: o.windowLabel,
        deliveryMunicipality: o.deliveryMunicipality, deliveryAddress: o.deliveryAddress, deliveryReference: o.deliveryReference,
        deliveryLat: o.deliveryLat ?? null, deliveryLng: o.deliveryLng ?? null, recipientName: o.recipientName, recipientPhone: o.recipientPhone,
        isGift: o.isGift, notes: o.notes, total: o.total, giftWrap: o.giftWrap, hideSender: o.hideSender,
        customer: { name: cu.name, phone: cu.phone }, store: { name: s.name, phone: s.phone, address: s.address, municipality: s.municipality },
        items: o.items.map((i: A) => ({ name: i.name, variantName: i.variantName, quantity: i.quantity })),
        payments: db.payments.filter((p: A) => p.orderId === o.id).map((p: A) => ({ method: p.method, status: p.status })),
      };
      return ['DELIVERED', 'CANCELLED'].includes(o.status) ? { ...order, deliveryAddress: null, recipientPhone: null, customer: null } : order;
    };
    const mine = () => db.orders.filter((o: A) => o.delivery?.courierId === c.id);
    if (r === 'GET /courier/deliveries') return mine().sort((a: A, b: A) => (b.delivery.assignedAt ?? '').localeCompare(a.delivery.assignedAt ?? ''))
      .map((o: A) => ({ ...o.delivery, order: view(o) }));
    if (r === 'GET /courier/earnings') {
      const done = mine().filter((o: A) => o.delivery.deliveredAt).map((o: A) => o.delivery);
      const today = new Date().toISOString().slice(0, 10), month = today.slice(0, 7);
      const pick = (pre: string) => done.filter((d: A) => d.deliveredAt.startsWith(pre));
      const sum = (xs: A[]) => ({ deliveries: xs.length, earnings: xs.reduce((n: number, d: A) => n + d.courierPay, 0) });
      return { today: sum(pick(today)), month: sum(pick(month)), allTime: sum(done) };
    }
    if ((m = path.match(/^\/courier\/deliveries\/([^/]+)\/transition$/))) {
      const o = db.orders.find((x: A) => x.id === m![1] && (x.delivery?.courierId === c.id || c.role === 'ADMIN')) ?? fail(404, 'Entrega não encontrada');
      transition(o.id, body.to, { type: 'COURIER', userId: c.id }, { note: body.note, code: body.code });
      return view(o);
    }
    fail(404, 'Not Found');
  }

  // store portal
  if (path.startsWith('/merchant')) {
    const me_ = need();
    if (r === 'GET /merchant/stores') return db.members.filter((x: A) => x.userId === me_.id).map((x: A) => ({ ...x, store: store(x.storeId) }));
    if (r === 'POST /merchant/stores') {
      if (!body.name || body.name.length < 2) fail(400, 'Indique o nome da loja');
      if (!body.description || body.description.length < 10) fail(400, 'description must be longer than or equal to 10 characters');
      const base = body.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const taken = db.stores.filter((s: A) => s.slug.startsWith(base)).length;
      const s = { id: cuid('s'), slug: taken ? `${base}-${taken + 1}` : base, name: body.name, description: body.description, logoUrl: null, coverUrl: null, phone: phoneNorm(body.phone),
        municipality: body.municipality, address: body.address, status: 'PENDING', nif: body.nif ?? null, commissionBps: null, openingHours: null, policies: null,
        offersPickup: true, offersStoreDelivery: false, offersPlatformDelivery: true, storeDeliveryFee: 0, minOrderValue: 0, giftWrapFee: null, isFeatured: false, createdAt: now(), updatedAt: now() };
      db.stores.push(s);
      db.members.push({ id: cuid('sm'), storeId: s.id, userId: me_.id, role: 'OWNER', createdAt: now() });
      for (const categoryId of body.categoryIds ?? []) db.storeCategories.push({ storeId: s.id, categoryId });
      audit(me_.id, 'store.apply', 'Store', s.id);
      return s;
    }
    if (!(m = path.match(/^\/merchant\/stores\/([^/]+)(\/.*)?$/))) fail(404, 'Not Found');
    const sid = m![1], sub = m![2] ?? '';
    const s = store(sid) ?? fail(404, 'Loja não encontrada');
    if (sub.startsWith('/chats')) {
      access(me_, sid, 'manageOrders');
      if (sub === '/chats' && method === 'GET') return db.conversations.filter((x: A) => x.storeId === sid).sort(byRecent)
        .map((x: A) => ({ ...x, customer: { id: x.customerId, name: userById(x.customerId).name }, last: lastOf(x.id), unread: unreadIn(x, 'STORE') }));
      if (sub === '/chats' && method === 'POST') {
        if (!body.orderId) fail(400, 'orderId must be a string');
        const o = db.orders.find((y: A) => y.id === body.orderId && y.storeId === sid) ?? fail(404, 'Encomenda não encontrada');
        let x = db.conversations.find((y: A) => y.customerId === o.customerId && y.storeId === sid);
        if (!x) { x = { id: cuid('cv'), customerId: o.customerId, storeId: sid, lastMessageAt: now(), customerReadAt: null, storeReadAt: null, createdAt: now() }; db.conversations.push(x); }
        postMessage(x, me_.id, 'STORE', body.body, o.id);
        return { id: x.id };
      }
      let mm: RegExpMatchArray | null;
      if ((mm = sub.match(/^\/chats\/for-order\/([^/]+)$/))) {
        const o = db.orders.find((y: A) => y.id === mm![1] && y.storeId === sid) ?? fail(404, 'Encomenda não encontrada');
        return { id: db.conversations.find((y: A) => y.customerId === o.customerId && y.storeId === sid)?.id ?? null };
      }
      if ((mm = sub.match(/^\/chats\/([^/]+)(\/messages)?$/))) {
        const x = db.conversations.find((y: A) => y.id === mm![1] && y.storeId === sid) ?? fail(404, 'Conversa não encontrada');
        if (mm[2] && method === 'POST') return postMessage(x, me_.id, 'STORE', body.body, body.orderId);
        x.storeReadAt = now();
        const orders = db.orders.filter((o: A) => o.customerId === x.customerId && o.storeId === sid && o.status !== 'AWAITING_PAYMENT').slice(0, 5)
          .map((o: A) => ({ id: o.id, number: o.number, status: o.status, total: o.total, createdAt: o.createdAt }));
        return { ...x, customer: { id: x.customerId, name: userById(x.customerId).name }, messages: chatMessages(x.id), orders };
      }
      fail(404, 'Not Found');
    }
    if (sub === '' && method === 'GET') {
      let mem: A; try { mem = access(me_, sid, 'manageOrders'); } catch { mem = access(me_, sid, 'viewFinance'); }
      return { ...s, serviceZones: zonesOfStore(sid), categories: db.storeCategories.filter((x: A) => x.storeId === sid).map((x: A) => ({ ...x, category: cat(x.categoryId) })), myRole: mem.role };
    }
    if (sub === '' && method === 'PATCH') {
      access(me_, sid, 'manageStore');
      const { zoneIds, ...data } = body;
      if (zoneIds) { db.storeZones = db.storeZones.filter((z: A) => z.storeId !== sid).concat(zoneIds.map((zoneId: string) => ({ storeId: sid, zoneId }))); }
      Object.assign(s, data, { updatedAt: now() });
      return s;
    }
    if (sub === '/products' && method === 'GET') { access(me_, sid, 'manageInventory'); return db.products.filter((p: A) => p.storeId === sid).sort((a: A, b: A) => b.updatedAt.localeCompare(a.updatedAt)).map(productFull); }
    if (sub === '/products' && method === 'POST') {
      access(me_, sid, 'manageProducts');
      if (!body.name) fail(400, 'Indique o nome'); if (!(body.price > 0)) fail(400, 'price must not be less than 1');
      if (!body.variants?.length) fail(400, 'Adicione pelo menos uma opção');
      const { variants, occasionIds, ...data } = body;
      const p = { id: cuid('p'), storeId: sid, compareAtPrice: null, popularity: 0, isFeatured: false, isRemoved: false, isAvailable: true, isPersonalizable: false, prepTimeMins: 60, ...data, images: data.images ?? [], createdAt: now(), updatedAt: now() };
      db.products.push(p);
      for (const v of variants) {
        const nv = { id: cuid('v'), productId: p.id, name: v.name, priceDelta: v.priceDelta ?? 0, stock: v.stock ?? 0, lowStockAt: 3, sku: null };
        db.variants.push(nv);
        if (nv.stock > 0) db.movements.unshift({ id: cuid('m'), variantId: nv.id, delta: nv.stock, reason: 'RESTOCK', orderId: null, actorId: me_.id, note: null, createdAt: now() });
      }
      for (const occasionId of occasionIds ?? []) db.productOccasions.push({ productId: p.id, occasionId });
      return productFull(p);
    }
    if ((m = sub.match(/^\/products\/([^/]+)$/))) {
      access(me_, sid, 'manageProducts');
      const p = db.products.find((x: A) => x.id === m![1] && x.storeId === sid) ?? fail(404, 'Produto não encontrado');
      if (method === 'DELETE') { p.isAvailable = false; p.isRemoved = true; return { ok: true }; }
      const { variants, occasionIds, ...data } = body;
      Object.assign(p, data, { updatedAt: now() });
      if (occasionIds) db.productOccasions = db.productOccasions.filter((x: A) => x.productId !== p.id).concat(occasionIds.map((occasionId: string) => ({ productId: p.id, occasionId })));
      for (const v of variants ?? []) {
        if (v.id) { const ex = db.variants.find((x: A) => x.id === v.id && x.productId === p.id); if (ex) Object.assign(ex, { name: v.name, priceDelta: v.priceDelta }); }
        else { const nv = { id: cuid('v'), productId: p.id, name: v.name, priceDelta: v.priceDelta ?? 0, stock: v.stock ?? 0, lowStockAt: 3, sku: null }; db.variants.push(nv);
          if (nv.stock > 0) db.movements.unshift({ id: cuid('m'), variantId: nv.id, delta: nv.stock, reason: 'RESTOCK', orderId: null, actorId: me_.id, note: null, createdAt: now() }); }
      }
      return productFull(p);
    }
    if ((m = sub.match(/^\/variants\/([^/]+)\/stock$/))) {
      access(me_, sid, 'manageInventory');
      const v = db.variants.find((x: A) => x.id === m![1] && db.products.some((p: A) => p.id === x.productId && p.storeId === sid)) ?? fail(404, 'Opção não encontrada');
      if (v.stock + body.delta < 0) fail(400, 'Stock não pode ficar negativo');
      v.stock += body.delta;
      db.movements.unshift({ id: cuid('m'), variantId: v.id, delta: body.delta, reason: body.delta > 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT', orderId: null, actorId: me_.id, note: body.note ?? null, createdAt: now() });
      return v;
    }
    if (sub === '/stock-movements') {
      access(me_, sid, 'manageInventory');
      return db.movements.filter((x: A) => { const v = db.variants.find((y: A) => y.id === x.variantId); return v && db.products.find((p: A) => p.id === v.productId)?.storeId === sid; })
        .slice(0, 100).map((x: A) => { const v = db.variants.find((y: A) => y.id === x.variantId); return { ...x, variant: { name: v.name, product: { name: db.products.find((p: A) => p.id === v.productId).name } } }; });
    }
    if (sub === '/low-stock') {
      access(me_, sid, 'manageInventory');
      return db.variants.filter((v: A) => { const p = db.products.find((x: A) => x.id === v.productId); return p.storeId === sid && !p.isRemoved && v.stock <= v.lowStockAt; })
        .map((v: A) => ({ ...v, product: (({ id, name }) => ({ id, name }))(db.products.find((x: A) => x.id === v.productId)) }));
    }
    if (sub === '/orders') { access(me_, sid, 'manageOrders'); return db.orders.filter((o: A) => o.storeId === sid && (q.status ? o.status === q.status : o.status !== 'AWAITING_PAYMENT')).map(merchantView); }
    if ((m = sub.match(/^\/orders\/([^/]+)(\/transition)?$/))) {
      access(me_, sid, 'manageOrders');
      const o = db.orders.find((x: A) => x.id === m![1] && x.storeId === sid) ?? fail(404, 'Encomenda não encontrada');
      if (m[2]) transition(o.id, body.to, { type: 'STORE', userId: me_.id }, { note: body.note, code: body.code });
      return merchantView(o);
    }
    if (sub === '/finance') {
      access(me_, sid, 'viewFinance');
      const days = Math.min(Math.max(+q.days || 30, 1), 366);
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const orders = db.orders.filter((o: A) => o.storeId === sid && o.createdAt >= since && o.status !== 'AWAITING_PAYMENT').sort((a: A, b: A) => a.createdAt.localeCompare(b.createdAt))
        .map((o: A) => ({ number: o.number, status: o.status, total: o.total, subtotal: o.subtotal, discount: o.discount, commission: o.commission, storeEarnings: o.storeEarnings, createdAt: o.createdAt,
          payments: db.payments.filter((p: A) => p.orderId === o.id).map((p: A) => ({ method: p.method, status: p.status })) }));
      const done = orders.filter((o: A) => o.status === 'DELIVERED');
      const open = orders.filter((o: A) => !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status));
      const sum = (xs: A[], k: string) => xs.reduce((t, o) => t + o[k], 0);
      const daily = new Map<string, A>();
      for (const o of done) { const d = o.createdAt.slice(0, 10); const row = daily.get(d) ?? { date: d, orders: 0, sales: 0, earnings: 0 }; row.orders++; row.sales += o.total; row.earnings += o.storeEarnings; daily.set(d, row); }
      return { days, completedOrders: done.length, cancelledOrders: orders.filter((o: A) => ['CANCELLED', 'REJECTED'].includes(o.status)).length,
        grossSales: sum(done, 'total'), commission: sum(done, 'commission'), finalizedEarnings: sum(done, 'storeEarnings'), estimatedEarnings: sum(open, 'storeEarnings'), daily: [...daily.values()], orders };
    }
    if (sub === '/staff' && method === 'GET') { access(me_, sid, 'manageStaff'); return db.members.filter((x: A) => x.storeId === sid).map((x: A) => ({ ...x, user: (({ id, name, phone }) => ({ id, name, phone }))(userById(x.userId)) })); }
    if (sub === '/staff' && method === 'POST') {
      access(me_, sid, 'manageStaff');
      const target = db.users.find((x: A) => x.phone === phoneNorm(body.phone)) ?? fail(404, 'Peça à pessoa para criar uma conta EntreLaços com este telefone primeiro');
      const ex = db.members.find((x: A) => x.storeId === sid && x.userId === target.id);
      if (ex) { ex.role = body.role; return ex; }
      const nm = { id: cuid('sm'), storeId: sid, userId: target.id, role: body.role, createdAt: now() }; db.members.push(nm); return nm;
    }
    if ((m = sub.match(/^\/staff\/([^/]+)$/))) {
      access(me_, sid, 'manageStaff');
      const mm = db.members.find((x: A) => x.id === m![1] && x.storeId === sid) ?? fail(404, 'Not Found');
      if (mm.role === 'OWNER' && db.members.filter((x: A) => x.storeId === sid && x.role === 'OWNER').length === 1) fail(400, 'A loja precisa de pelo menos um proprietário');
      db.members = db.members.filter((x: A) => x !== mm); return { ok: true };
    }
    if (sub === '/coupons' && method === 'GET') { access(me_, sid, 'manageProducts'); return db.coupons.filter((c: A) => c.storeId === sid); }
    if (sub === '/coupons' && method === 'POST') {
      access(me_, sid, 'manageProducts');
      const c = { id: cuid('cp'), storeId: sid, uses: 0, isActive: true, minSubtotal: 0, percentOff: null, amountOff: null, maxUses: null, expiresAt: null, ...body, code: String(body.code).trim().toUpperCase(), createdAt: now() };
      db.coupons.push(c); return c;
    }
  }

  // admin
  if (path.startsWith('/admin')) {
    const a = admin();
    if (r === 'GET /admin/metrics') {
      const days = Math.min(Math.max(+q.days || 30, 1), 366);
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const orders = db.orders.filter((o: A) => o.createdAt >= since);
      const delivered = orders.filter((o: A) => o.status === 'DELIVERED');
      const paid = orders.filter((o: A) => o.status !== 'AWAITING_PAYMENT');
      const gmv = delivered.reduce((t: number, o: A) => t + o.total, 0);
      const commission = delivered.reduce((t: number, o: A) => t + o.commission, 0);
      const pdr = delivered.filter((o: A) => o.fulfilment === 'PLATFORM_DELIVERY').reduce((t: number, o: A) => t + o.deliveryFee, 0);
      const per = new Map<string, number>(); for (const o of paid) per.set(o.customerId, (per.get(o.customerId) ?? 0) + 1);
      const area: A = {}; for (const o of paid) if (o.deliveryMunicipality) area[o.deliveryMunicipality] = (area[o.deliveryMunicipality] ?? 0) + 1;
      const pays = db.payments.filter((p: A) => p.createdAt >= since);
      const ok = pays.filter((p: A) => p.status === 'CONFIRMED').length, bad = pays.filter((p: A) => p.status === 'FAILED').length;
      const pct = (x: number, y: number) => (y ? Math.round((x / y) * 1000) / 10 : 0);
      return { days, totalOrders: paid.length, deliveredOrders: delivered.length, gmv, platformRevenue: commission + pdr, commission, platformDeliveryRevenue: pdr,
        averageOrderValue: delivered.length ? Math.round(gmv / delivered.length) : 0, activeCustomers: per.size, repeatPurchaseRate: pct([...per.values()].filter((x) => x > 1).length, per.size),
        totalCustomers: db.users.filter((x: A) => x.role === 'CUSTOMER').length, activeStores: db.stores.filter((s: A) => s.status === 'APPROVED').length, pendingStores: db.stores.filter((s: A) => s.status === 'PENDING').length,
        deliveryCompletionRate: pct(delivered.length, paid.filter((o: A) => !['CANCELLED', 'REJECTED'].includes(o.status)).length),
        cancellationRate: pct(paid.filter((o: A) => ['CANCELLED', 'REJECTED'].includes(o.status)).length, paid.length),
        paymentSuccessRate: pct(ok, ok + bad), paymentFailureRate: pct(bad, ok + bad), ordersByArea: area };
    }
    if (r === 'GET /admin/stores') {
      return db.stores.filter((s: A) => !q.status || s.status === q.status).sort((x: A, y: A) => y.createdAt.localeCompare(x.createdAt)).map((s: A) => ({
        ...s, members: db.members.filter((x: A) => x.storeId === s.id && x.role === 'OWNER').map((x: A) => ({ ...x, user: (({ name, phone }) => ({ name, phone }))(userById(x.userId)) })),
        _count: { products: db.products.filter((p: A) => p.storeId === s.id).length, orders: db.orders.filter((o: A) => o.storeId === s.id).length },
      }));
    }
    if ((m = path.match(/^\/admin\/stores\/([^/]+)$/))) {
      const s = store(m[1]) ?? fail(404, 'Loja não encontrada');
      const { note, ...data } = body; Object.assign(s, data, { updatedAt: now() });
      audit(a.id, 'store.status', 'Store', s.id, body);
      for (const mm of db.members.filter((x: A) => x.storeId === s.id && x.role === 'OWNER')) notify(mm.userId, `Loja ${s.name}`, `Estado: ${s.status}${note ? ` — ${note}` : ''}`);
      return s;
    }
    if (r === 'GET /admin/users') {
      const t = (q.q ?? '').toLowerCase();
      return db.users.filter((x: A) => (!q.role || x.role === q.role) && (!t || `${x.name} ${x.phone} ${x.email ?? ''}`.toLowerCase().includes(t)))
        .map((x: A) => ({ id: x.id, name: x.name, phone: x.phone, email: x.email, role: x.role, isSuspended: !!x.isSuspended, createdAt: x.createdAt, courierProfile: x.courierProfile, _count: { orders: db.orders.filter((o: A) => o.customerId === x.id).length } }));
    }
    if ((m = path.match(/^\/admin\/users\/([^/]+)$/))) {
      if (m[1] === a.id) fail(400, 'Não pode suspender a sua própria conta');
      const x = userById(m[1]) ?? fail(404, 'Not Found'); x.isSuspended = !!body.isSuspended; return { id: x.id, isSuspended: x.isSuspended };
    }
    if (r === 'GET /admin/couriers') return db.users.filter((x: A) => x.role === 'COURIER' && (q.all === '1' || !x.isSuspended)).sort((a: A, b: A) => a.name.localeCompare(b.name))
      .map((x: A) => ({ id: x.id, name: x.name, phone: x.phone, isSuspended: !!x.isSuspended, createdAt: x.createdAt, courierProfile: x.courierProfile,
        _count: { courierDeliveries: db.orders.filter((o: A) => o.delivery?.courierId === x.id && !o.delivery.deliveredAt && !['CANCELLED', 'REJECTED'].includes(o.status)).length } }));
    if (r === 'POST /admin/couriers') {
      if (!body.name || body.name.trim().length < 2) fail(400, 'name must be longer than or equal to 2 characters');
      if (!['mota', 'carro', 'bicicleta'].includes(body.vehicle)) fail(400, 'vehicle must be one of the following values: mota, carro, bicicleta');
      const phone = phoneNorm(body.phone ?? '');
      const ex = db.users.find((x: A) => x.phone === phone);
      if (ex && ex.role !== 'CUSTOMER') fail(400, ex.role === 'COURIER' ? 'Este número já é de um estafeta' : 'Este número pertence a um administrador');
      if (ex && db.members.some((x: A) => x.userId === ex.id)) fail(400, 'Este número pertence à equipa de uma loja');
      if (!ex && (!body.password || body.password.length < 8)) fail(400, 'Indique uma palavra-passe inicial (mínimo 8 caracteres)');
      const profile = { vehicle: body.vehicle, plate: body.plate || null, isVerified: true, isOnline: false };
      let u2 = ex;
      if (ex) { ex.role = 'COURIER'; ex.courierProfile = { ...profile, userId: ex.id }; }
      else {
        u2 = { id: cuid('u'), name: body.name.trim(), phone, email: null, role: 'COURIER', locale: 'pt', isSuspended: false, createdAt: now(), courierProfile: null };
        u2.courierProfile = { ...profile, userId: u2.id };
        db.users.push(u2); db.passwords[u2.id] = body.password;
      }
      audit(a.id, 'courier.add', 'User', u2.id, { existing: !!ex });
      return { id: u2.id };
    }
    if ((m = path.match(/^\/admin\/couriers\/([^/]+)$/))) {
      const x = userById(m[1]); const p = x?.courierProfile ?? fail(404, 'Estafeta não encontrado');
      if (body.isVerified !== undefined) { p.isVerified = !!body.isVerified; if (!p.isVerified) p.isOnline = false; }
      if (body.vehicle) p.vehicle = body.vehicle;
      if (body.plate !== undefined) p.plate = body.plate || null;
      audit(a.id, 'courier.update', 'User', x.id, body);
      return p;
    }
    if (r === 'GET /admin/orders') {
      const t = (q.q ?? '').toLowerCase();
      return db.orders.filter((o: A) => (!q.status || o.status === q.status) && (!t || `${o.number} ${store(o.storeId).name} ${userById(o.customerId).name} ${userById(o.customerId).phone}`.toLowerCase().includes(t)))
        .map((o: A) => { const d = detail(o); const c = userById(o.customerId);
          return { ...o, store: { name: d.store.name }, customer: { name: c.name, phone: c.phone }, payments: d.payments.map((p: A) => ({ status: p.status, method: p.method })), delivery: d.delivery && { ...d.delivery, courier: d.delivery.courier && { name: d.delivery.courier.name } } }; });
    }
    if ((m = path.match(/^\/admin\/orders\/([^/]+)(?:\/(transition|assign))?$/))) {
      const o = db.orders.find((x: A) => x.id === m![1]) ?? fail(404, 'Encomenda não encontrada');
      if (m[2] === 'transition') return transition(o.id, body.to, { type: 'ADMIN', userId: a.id }, { note: body.note });
      if (m[2] === 'assign') {
        const c = db.users.find((x: A) => x.id === body.courierId && x.role === 'COURIER' && !x.isSuspended) ?? fail(404, 'Estafeta não encontrado');
        if (!o.delivery) fail(400, 'Esta encomenda não usa entrega da plataforma');
        if (o.delivery.deliveredAt) fail(400, 'Entrega já concluída');
        if (!c.courierProfile?.isVerified) fail(400, 'Este estafeta ainda não foi verificado');
        Object.assign(o.delivery, { courierId: c.id, assignedAt: now(), courierPay: body.courierPay ?? Math.round(o.delivery.fee * 0.7) });
        notify(c.id, 'Nova entrega atribuída', `Encomenda ${o.number} · recolher em ${store(o.storeId).name}`, o.id);
        audit(a.id, 'delivery.assign', 'Order', o.id, { courierId: c.id });
        notify(c.id, 'Nova entrega atribuída', `Encomenda ${o.number}`, o.id);
        return o.delivery;
      }
      return { ...detail(o), audit: db.audit.filter((x: A) => x.entityType === 'Order' && x.entityId === o.id) };
    }
    if (r === 'GET /admin/payments') return db.payments.filter((p: A) => !q.status || p.status === q.status).sort((x: A, y: A) => y.createdAt.localeCompare(x.createdAt))
      .map((p: A) => { const o = db.orders.find((x: A) => x.id === p.orderId); return { ...p, order: { number: o.number, status: o.status, store: { name: store(o.storeId).name } }, _count: { webhookEvents: p.provider === 'sandbox' && p.status !== 'PENDING' ? 1 : 0 } }; });
    if ((m = path.match(/^\/admin\/payments\/([^/]+)\/refresh$/))) return db.payments.find((p: A) => p.id === m![1]) ?? fail(404, 'Pagamento não encontrado');
    if (r === 'GET /admin/payments/issues') return { flags: [], badWebhooks: [] };
    if (r === 'GET /admin/settlements') {
      const by = new Map<string, A>();
      for (const o of db.orders.filter((x: A) => x.status === 'DELIVERED')) {
        const row = by.get(o.storeId) ?? { store: (({ id, name }) => ({ id, name }))(store(o.storeId)), orders: 0, total: 0, commission: 0, storeEarnings: 0 };
        row.orders++; row.total += o.total; row.commission += o.commission; row.storeEarnings += o.storeEarnings; by.set(o.storeId, row);
      }
      return [...by.values()];
    }
    if (r === 'GET /admin/zones') return db.zones;
    if (r === 'POST /admin/zones') {
      let z = db.zones.find((x: A) => x.municipality === body.municipality);
      if (z) Object.assign(z, body); else { z = { id: cuid('z'), etaMins: 60, isActive: true, ...body }; db.zones.push(z); db.zones.sort((x: A, y: A) => x.municipality.localeCompare(y.municipality)); }
      return z;
    }
  }
  return fail(404, `Cannot ${method} /v1${path}`);
}

export function install() {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(BASE)) return realFetch(input, init);
    const u = new URL(url);
    const path = u.pathname.replace(/^\/v1/, '') || '/';
    const q: Record<string, string> = {}; u.searchParams.forEach((v, k) => (q[k] = v));
    const method = (init.method ?? 'GET').toUpperCase();
    const body = init.body instanceof FormData ? init.body : init.body ? JSON.parse(String(init.body)) : {};
    await new Promise((r) => setTimeout(r, 90));
    try {
      const res = await handle(method, path, q, body, (init.headers ?? {}) as Record<string, string>);
      save();
      return new Response(JSON.stringify(res ?? {}), { status: method === 'POST' ? 201 : 200, headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      save();
      const status = e instanceof HttpError ? e.status : 500;
      if (!(e instanceof HttpError)) console.error(e);
      return new Response(JSON.stringify({ statusCode: status, message: (e as Error).message }), { status, headers: { 'Content-Type': 'application/json' } });
    }
  };
}
