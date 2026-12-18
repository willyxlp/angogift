-- Supabase exposes the `public` schema through its Data API (PostgREST) to anyone
-- holding the project's anon key. AngoGift never uses that API: every read and write
-- goes through the NestJS backend, which connects as the table owner (or a role with
-- BYPASSRLS) and enforces its own permissions.
--
-- Turning on Row Level Security with no policies makes every table invisible to the
-- Data API's `anon` and `authenticated` roles, so the anon key cannot read customer
-- data, orders or payments. The backend is unaffected: table owners and BYPASSRLS
-- roles skip RLS. On plain Postgres (local, CI) this is harmless.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  -- Belt and braces: on Supabase, also take back the default grants to the API roles.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
  END IF;
END $$;
