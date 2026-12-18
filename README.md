# EntreLaços

Gifts and multi-vendor marketplace for Angola. Customers buy gifts and products from local
businesses in Luanda, pay with **Multicaixa Express** (or cash on delivery), and get them
delivered to themselves or straight to someone else.

**Brand.** The logo (a heart tied from one ribbon, pink fading into black) lives in [`brand/`](brand/)
with a transparent PNG and an SVG traced from it. The web app draws it from
`apps/web/components/logo-data.ts` and animates it. Colours: pink `#D81B60`, bright pink `#FF3D84`,
wine `#6E0F3A`, near-black `#170B12`, gold accent `#FFB547`. Type: Fraunces (headings) and Plus Jakarta
Sans (text). Code names (`@angogift/*` packages, database name, app ids) still say `angogift`; only
what people see was renamed.

This repository is the **Phase 1 MVP** from the product concept: one backend shared by every
interface, with **Supabase** as the database and photo storage.

| Folder | What it is | Stack |
|---|---|---|
| `apps/api` | Central backend: auth, roles, catalogue, inventory, orders, payments, delivery, admin, audit log, photo uploads | NestJS 11, Prisma 6, PostgreSQL on Supabase |
| `apps/web` | **The web app**: customer shop (`/`), store operator portal (`/merchant`) and admin dashboard (`/admin`), one login | Next.js 15 |
| `apps/mobile` | Customer app (Portuguese first, English optional) | Expo SDK 58, Expo Router, React Native |
| `packages/shared` | Order state machine, statuses, money/commission maths, PT/EN labels | TypeScript |

The courier app from the concept is Phase 2. Couriers already have API endpoints
(`/v1/courier/*`), and in Phase 1 ops assign couriers by hand from the admin dashboard.

## The web app

| Page | What it does |
|---|---|
| `/` | Home: delivery area, search, banners, categories, popular gifts, nearby and featured stores, occasions, recently viewed |
| `/pesquisa` | Search and filters (category, occasion, price in Kz, delivers to my area, sort) |
| `/produto/:id`, `/loja/:slug`, `/lojas` | Product (options, personalisation, favourites), store pages, all stores |
| `/carrinho`, `/checkout` | Cart (one store at a time) and checkout: pin the delivery spot on a map (fills in the street and municipality), delivery or pickup, gift for someone else, card message, hide sender, gift wrap, scheduled date and time window, promo code, Multicaixa Express or cash |
| `/encomendas`, `/encomendas/:id` | Order history and live tracking, delivery code, payment retry, cancel, report a problem |
| `/mensagens` | Chat with stores: start from a store, product or order page; can point a message at an order. Unread count in the header |
| `/conta` | Profile and language, saved addresses (with a map pin), favourites, important dates, notifications, my stores |
| `/vender` | Store application (an admin approves it in `/admin/stores`) |
| `/login`, `/registar` | One login for everyone; customers land in the shop, store staff in `/merchant`, admins in `/admin` |
| `/estafeta`, `/estafeta/ganhos` | Delivery operator (courier) portal: assigned deliveries with pickup and drop-off, map pin, call buttons, one-tap next step (picked up, on the way, delivered with the customer's code), cash to collect, available/unavailable switch, earnings. Admins add and verify operators in `/admin/couriers` |
| `/merchant/*`, `/admin/*` | Store portal (with a **Mensagens** inbox, and the delivery pin on each order) and admin dashboard |

Portuguese by default with an **EN** switch in the header. All data goes through the API.

### Maps (free, OpenStreetMap)

The map uses [Leaflet](https://leafletjs.com) with OpenStreetMap tiles, and addresses are looked up
through the API (`GET /v1/geo/reverse`, `GET /v1/geo/search`), which calls
[Nominatim](https://nominatim.org). There is no API key and no cost, but the public servers have
usage rules that the API follows: at most one lookup per second, an identifying User-Agent,
results cached for 7 days, search only when the person presses Enter (no autocomplete), and the
OpenStreetMap credit on every map ([Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/),
[tile policy](https://operations.osmfoundation.org/policies/tiles/)). Set `GEOCODER_CONTACT` to a
contact email or site in production. When traffic grows, point `GEOCODER_URL` and
`NEXT_PUBLIC_MAP_TILE_URL` at a paid or self-hosted provider; nothing else changes. If the lookup
fails, the customer types the address as before; the pin is saved either way.

### Chat with stores

Customers no longer see store phone numbers: the public API leaves them out, and customers message
the store inside EntreLaços. One conversation per customer and store; staff who handle orders
(owner, manager, employee) answer from the store portal, and either side can attach an order to a
message. Each message creates an in-app notification. Pages poll every few seconds;
Supabase Realtime can replace polling later.

## Online demo (GitHub Pages)

**https://willyxlp.github.io/angogift/** opens a clickable demo of the web app: shop, store portal
and admin, with the real OpenStreetMap map and address search. It runs entirely in the browser
with demo data (an in-browser stand-in for the API, in `apps/web/preview`), so anything you add
stays in your browser; the **Pré-visualização** button switches between demo accounts and resets
the data. Payments are simulated. Rebuild it after changing the web app:
`pnpm --filter @angogift/web preview:pages` (writes `demo/`), then commit.

## Database: Supabase

The API uses Prisma, so the database is plain PostgreSQL: Supabase in production, a local
Postgres (or Docker) for development and CI. **To connect Supabase, follow
[`supabase/README.md`](supabase/README.md)**: run `supabase/setup.sql`, paste two connection
strings into `apps/api/.env`, run the migrations. Product photos go to Supabase Storage when
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set.

## Run it locally

You need Node 20+, pnpm 10, and PostgreSQL 16 (or Docker), or a Supabase project.

```bash
pnpm install
pnpm db:up                                  # Postgres in Docker (skip if you have one running)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

cd apps/api
npx prisma migrate deploy
npx prisma db seed                          # Luanda demo stores, products, zones, users
cd ../..

pnpm dev:api                                # http://localhost:4000/v1
pnpm dev:web                                # http://localhost:3000
pnpm dev:mobile                             # Expo; press "a" for Android, "w" for web
```

On a real phone, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to your computer's LAN IP
(for example `http://192.168.1.20:4000/v1`).

### Demo accounts (password `angogift123` for all)

| Who | Phone | Where to log in |
|---|---|---|
| Customer (Ana) | 923 000 001 | Web shop `/` or mobile app |
| Admin | +244 900 000 001 | Web `/admin` |
| Florist owner (Flores da Ilha) | +244 923 000 101 | Web `/merchant` |
| Bakery owner (Pastelaria Kianda) | +244 923 000 102 | Web `/merchant` |
| Bakery employee | +244 923 000 110 | Web `/merchant` (orders and stock only) |
| Bakery finance | +244 923 000 111 | Web `/merchant` (sales only) |
| Courier | +244 923 000 201 | API only in Phase 1 |

Promo code `BEMVINDO` gives 10% off orders over 10 000 Kz. "Chocolataria Mussulo" is a pending
store application for trying the admin approval flow.

## Try the whole flow

1. In the web shop (http://localhost:3000) or the app, open a product, add it to the cart, and check out as a gift with EntreLaços delivery.
2. Pay with Multicaixa Express. In sandbox mode the order screen shows **Simular aprovação**,
   which plays the part of the customer approving on their phone.
3. In the merchant portal the order appears under **Novas**. Accept it, then move it through
   preparation to **A aguardar estafeta**.
4. In the admin dashboard, open the order and assign a courier.
5. The courier marks it picked up and delivered using the customer's 4-digit delivery code
   (`POST /v1/courier/deliveries/:orderId/transition`).

`apps/api/test/order-flow.e2e.spec.ts` runs exactly this flow plus the failure cases.

## How payments work

Payments follow the concept's security rules: the **backend, never the app, decides when an order is paid**.

- Every provider sits behind one interface (`apps/api/src/payments/providers/payment-provider.ts`):
  `initiate`, `verifyWebhook`, `fetchStatus`, `refund`. Adding a provider never touches orders.
- Provider callbacks hit `POST /v1/payments/webhooks/:provider`. The raw body's HMAC signature
  is checked; unsigned or forged callbacks are stored and rejected.
- Each callback is stored once (`provider + eventId` is unique), so replays do nothing.
- The amount must match the order total, or the payment is failed and flagged for ops.
- Payment and order statuses are separate. Only a verified payment moves an order from
  `AWAITING_PAYMENT` to `CONFIRMED`.
- Checkout takes an `Idempotency-Key` header so a retry on a flaky connection never creates a
  second order. Stock is reserved atomically at checkout and released on cancel or rejection.
- Money is stored as whole kwanza (integers). Commission applies to product value after
  discounts, not to delivery fees (see `packages/shared/src/money.ts`).

### Going live with Multicaixa Express

`MCX_PROVIDER=sandbox` simulates the flow. To go live you need an agreement and credentials from
an authorised gateway (for example EMIS's online payment gateway or an approved aggregator),
their API docs and a test environment. Then write one adapter class implementing
`PaymentProvider`, register it in `apps/api/src/orders/orders.module.ts`, and set
`MCX_PROVIDER` to its name. Nothing else changes.

Set `EXPO_PUBLIC_SANDBOX_PAYMENTS=false` in production builds to hide the test buttons. The
sandbox endpoint refuses to run unless `MCX_PROVIDER=sandbox`.

## Order lifecycle

```
AWAITING_PAYMENT → CONFIRMED → ACCEPTED → PREPARING ┬→ AWAITING_COURIER → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED
                                       ↘ REJECTED   ├→ OUT_FOR_DELIVERY (store's own delivery) ────────→ DELIVERED
                                                    └→ READY_FOR_PICKUP ───────────────────────────────→ DELIVERED
```

Who may make each move (customer, store, courier, admin, system) is defined once in
`packages/shared/src/order-flow.ts` and enforced by the API. Every change writes an order event
and an audit log entry and notifies the customer.

## Store roles

| Role | Orders | Products | Stock | Sales and finance | Staff and settings |
|---|---|---|---|---|---|
| Owner | ✓ | ✓ | ✓ | ✓ | ✓ |
| Manager | ✓ | ✓ | ✓ | | |
| Employee | ✓ | | ✓ | | |
| Finance | | | | ✓ | |

## What's not built yet

These are listed in the concept and left for later phases or need decisions first:

- A real Multicaixa Express adapter (needs provider access, see above).
- Push notifications (Firebase). Notifications are stored and shown in-app; `NotificationService` is the hook.
- Chat in the mobile app (the web app has it), photos in chat, and live chat updates (pages poll).
- Live courier tracking on the map and automatic courier assignment (Phase 2). The courier portal is in the web app; the mobile app is still customer-only.
- Multi-store checkout (Phase 2, after single-store is reliable).
- Settlement payouts to stores. Earnings and settlements are calculated and shown, payouts are manual.
- Reviews, support tickets, sponsored listings, subscriptions (Phase 3).
- Demo product photos come from picsum.photos placeholders; replace with real photos.
- The support button in the app opens a placeholder WhatsApp number.
