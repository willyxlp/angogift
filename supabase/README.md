# Running EntreLaços on Supabase

EntreLaços keeps its own backend (`apps/api`, NestJS + Prisma). Supabase provides the
**PostgreSQL database** and **Storage** for product photos. The web app and mobile app
still talk only to the API, so every business rule (payments, stock, order states,
store permissions) stays in one place.

```
Browser / phone  →  EntreLaços API (NestJS)  →  Supabase Postgres
                                           →  Supabase Storage (photos)
```

## 1. Create the project

1. At [supabase.com](https://supabase.com) create a project. Pick the region closest to
   Angola that your plan offers (for example `eu-west` or `af-south` if available).
2. Open **SQL Editor**, paste [`setup.sql`](./setup.sql), change the password in it, and run it.
   This creates a `prisma` database user and the `product-images` bucket.
3. Under **Project Settings → Data API**, turn the Data API **off**. EntreLaços doesn't use it.
   (Even if it's left on, the migration `supabase_lockdown` turns on Row Level Security with
   no policies on every table, so the anon key can't read anything.)

## 2. Connection strings

Click **Connect** at the top of the dashboard and copy the **Session pooler** string
(port 5432). Change the user from `postgres.<ref>` to `prisma.<ref>` and use the password
from `setup.sql`. In `apps/api/.env`:

```bash
# The API is a long-running server, so the session pooler is the right choice.
DATABASE_URL=postgres://prisma.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
DIRECT_URL=postgres://prisma.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

If you later run the API on serverless functions, switch `DATABASE_URL` to the
**Transaction pooler** (port 6543) and add `?pgbouncer=true`; keep `DIRECT_URL` on 5432
for migrations.

## 3. Create the tables and demo data

```bash
cd apps/api
npx prisma migrate deploy      # creates every table, then locks them down for the Data API
npx prisma db seed             # optional: Luanda demo stores, products and accounts
```

## 4. Photo uploads

From **Project Settings → API Keys** copy the project URL and the `service_role`
(secret) key into `apps/api/.env`:

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role key>   # server only, never put this in the web app
SUPABASE_STORAGE_BUCKET=product-images
```

Restart the API. In the store portal, **Produtos → Editar → Carregar fotos** and
**Loja e entregas → Carregar imagem** now upload straight to Supabase Storage. Without
these settings the portal falls back to pasting image links.

## 5. Deploying

- **API**: any Node host that runs a long-lived process (Render, Railway, Fly.io, a VPS).
  Build with `pnpm --filter @angogift/api build`, start with `node apps/api/dist/main.js`,
  and set the env vars above plus `JWT_SECRET`, `MCX_*` and `CORS_ORIGINS` (your web domain).
- **Web app**: Vercel or any Next.js host. Set `NEXT_PUBLIC_API_URL` to the API's public
  URL ending in `/v1`.
- Keep `MCX_PROVIDER=sandbox` until real Multicaixa Express credentials exist. The
  "Simular aprovação" test buttons only appear while the API is in sandbox mode.

## 5. Check it from GitHub (no local setup)

Add the connection strings as repository secrets (**Settings → Secrets and variables → Actions**):
`SUPABASE_DATABASE_URL`, `SUPABASE_DIRECT_URL`, and optionally `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY`. Then **Actions → Supabase check → Run workflow**. It applies the
migrations, checks Row Level Security on every table and, if Storage secrets are set, uploads and
deletes a test photo. Type `reset` in the box only for a test project: it wipes the database,
loads the demo data and runs the full end-to-end tests against Supabase.
