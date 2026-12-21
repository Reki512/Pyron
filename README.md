# PYRON – Fire Safety Management & Simulation Platform

Webová platforma pro správu požární ochrany budov. Stav vývoje a ověření: **[PYRON_IMPLEMENTATION.md](PYRON_IMPLEMENTATION.md)**.

**Fáze 1 (hotovo):** organizace a role (RBAC + Row Level Security), klienti, objekty (areál → budova → podlaží → místnost), dokumentové centrum s verzemi a schvalováním, dashboard, auditní historie, globální vyhledávání a orientační evakuační simulátor napojený na databázi.

## Spuštění lokálně

Požadavky: Node.js 20+, PostgreSQL 15+.

```bash
npm install
cp .env.example .env.local        # doplňte SESSION_SECRET a FILE_SIGNING_SECRET (min. 32 znaků)
createdb -h 127.0.0.1 -p 54322 -U postgres pyron
npm run db:migrate                # lokálně aplikuje i db/local (náhrada Supabase Auth)
npm run build && npm start        # http://localhost:3000
```

Pak se zaregistrujte a založte organizaci.

Přechod na Supabase: [docs/SUPABASE.md](docs/SUPABASE.md).

## Testy

```bash
npm run typecheck
npm test                          # RLS: izolace organizací a oprávnění přímo v databázi
BASE_URL=http://localhost:3000 npm run test:e2e   # Playwright (musí být nainstalovaný)
```

## Struktura

| Cesta | Obsah |
|---|---|
| `src/app/` | stránky (App Router) a API (soubory, export, vyhledávání, ZIP) |
| `src/lib/` | databáze (`withUser` + RLS), autentizace, úložiště, server actions |
| `src/components/` | design systém: shell, formuláře, dialogy, toast, command palette |
| `supabase/migrations/` | schéma databáze (Supabase-kompatibilní) |
| `db/local/` | jen lokální náhrada Supabase (`auth.users`, `auth.uid()`) |
| `public/legacy/evakuace/` | původní 2D/3D evakuační simulátor (orientační prototyp) |
| `identity/` | identita značky PYRON (HTML + PDF) |
| `docs/` | dokumentace, model simulátoru, jednosouborový náhled simulátoru |

## Důležité omezení

Evakuační simulátor je orientační prototyp. Výsledky nenahrazují odborné posouzení ani certifikovaný software a nedokládají soulad s předpisy.

## Licence třetích stran

Inter (SIL OFL 1.1) – `public/fonts/LICENSE-Inter.txt` · Three.js (MIT) – `public/legacy/evakuace/assets/vendor/LICENSE-three.txt` · Next.js, React, pg, zod, jose, bcryptjs, lucide-react (MIT/ISC).

