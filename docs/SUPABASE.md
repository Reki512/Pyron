# Přechod z lokální databáze na Supabase

Schéma je napsané pro Supabase: používá `auth.users`, `auth.uid()` a roli `authenticated`.
Soubor `db/local/000_supabase_shim.sql` se na Supabase **nespouští** (tyto objekty tam už jsou).

1. Založte projekt v Supabase (region `eu-central-1`, Frankfurt).
2. Spusťte migraci `supabase/migrations/20261221000100_core_platform.sql`:
   - přes Supabase CLI: `supabase link --project-ref <ref>` a `supabase db push`, nebo
   - v SQL Editoru vložte obsah souboru.
3. Zkontrolujte bezpečnostní doporučení (Database → Advisors). Všechny tabulky mají zapnuté RLS.
4. V aplikaci vyměňte dva adaptéry:
   - `src/lib/auth.ts` → `@supabase/ssr` (přihlášení přes Supabase Auth; `getSession()` vrací `{ id, email, name }`),
   - `src/lib/db.ts` → dotazy přes `supabase-js` s JWT uživatele (RLS politiky zůstávají beze změny),
     nebo přímé připojení přes pooler s `set local role authenticated` a `request.jwt.claims` (jako lokálně),
   - `src/lib/storage.ts` → Supabase Storage (privátní bucket, `createSignedUrl` s krátkou platností).
5. Proměnné prostředí: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (klient), `SUPABASE_SERVICE_ROLE_KEY` **jen na serveru**.
6. Spusťte `npm test` proti nové databázi (vyžaduje `DATABASE_ADMIN_URL`) a `npm run test:e2e`.
