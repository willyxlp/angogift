-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Creates a dedicated database user for the AngoGift API (via Prisma) and the
-- public bucket for product photos and store logos.

-- 1. Database user for the API. Replace the password before running.
create user "prisma" with password 'CHANGE-ME-to-a-long-random-password' bypassrls createdb;
grant "prisma" to "postgres";
grant usage on schema public to prisma;
grant create on schema public to prisma;
grant all on all tables in schema public to prisma;
grant all on all routines in schema public to prisma;
grant all on all sequences in schema public to prisma;
alter default privileges for role postgres in schema public grant all on tables to prisma;
alter default privileges for role postgres in schema public grant all on routines to prisma;
alter default privileges for role postgres in schema public grant all on sequences to prisma;

-- 2. Storage bucket for images. Public read, so photos load straight in the browser.
-- Uploads only happen from the API with the service_role key, after it checks the
-- user may edit that store; there are no upload policies for anon or signed-in users.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
