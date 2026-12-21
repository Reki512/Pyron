# PYRON – stav implementace

Platforma: **PYRON – Fire Safety Management & Simulation Platform**.
Specifikace: master prompt (7 fází). Tento soubor eviduje, co je hotové, co chybí a co je ověřeno.
Poslední aktualizace: 21. 12. 2026 · Fáze 1 (Core Platform) – první dodávka.

## 1. Audit výchozího stavu (před Fází 1)

| Část | Stav před přestavbou | Rozhodnutí |
|---|---|---|
| Aplikace | Jedna statická stránka (vanilla JS, ~900 řádků), 2D/3D editor půdorysu a orientační evakuační simulace na mřížce 0,25 m | **Zachována** jako modul *Evacuation Simulation* (`public/legacy/evakuace/`), napojená na databázi |
| Data | Jen `localStorage` prohlížeče, žádný server, žádná autentizace | Nahrazeno PostgreSQL + RLS |
| 3D | Three.js 0.160 přibalený (offline) | Beze změny |
| Identita | `identity/pyron-identita.html/.pdf` (Inter, #0071E3, plamen) | Použita jako základ design systému |
| Testy | Playwright skripty bez struktury (`tests-legacy/`) | Ponechány; nové testy v `tests/` a `tests-e2e/` |

## 2. Architektura

| Vrstva | Technologie | Poznámka |
|---|---|---|
| Frontend + server | Next.js 15.5 (App Router), React 19, TypeScript (strict) | Server Components, Server Actions |
| Styling | Vlastní design systém (`src/app/globals.css`), tokeny světlý/tmavý režim | Bez Tailwindu – navazuje na identitu PYRON |
| Databáze | PostgreSQL 16+ (lokálně), cílově Supabase (PG 17) | Migrace v `supabase/migrations/` |
| Oprávnění | RBAC v DB + **Row Level Security** na všech tabulkách | UI jen skrývá; vynucuje databáze |
| Autentizace | Lokální adaptér (`src/lib/auth.ts`): `auth.users`, bcrypt, podepsaná session cookie (HS256, 12 h) | Při přechodu na Supabase nahradit `@supabase/ssr` |
| Soubory | Lokální adaptér (`src/lib/storage.ts`), krátkodobé HMAC podepsané odkazy (5 min) | Cílově Supabase Storage / S3 |
| Grafy | Vlastní SVG (bez knihovny) | |
| Ikony | lucide-react | |

Princip přístupu k datům: každý dotaz běží v transakci pod rolí `authenticated` s `request.jwt.claims` (stejně jako PostgREST v Supabase) – viz `withUser()` v `src/lib/db.ts`. Aplikační DB role `pyron_app` sama nemá žádná práva na tabulky. Privilegovaný pool slouží jen k přihlášení a k doručení souboru po ověření podpisu.

## 3. Implementované moduly (Fáze 1)

| Modul | Stav | Funkce |
|---|---|---|
| Registrace, přihlášení, odhlášení | ✅ | Validace, bcrypt (cost 12), limit pokusů (10 / 15 min / IP+e-mail, v paměti), stejná odezva pro neexistující účet |
| Organizace (multi-tenant) | ✅ | Založení, přepínání, úprava údajů; izolace dat přes RLS |
| Role a oprávnění | ✅ | 10 výchozích rolí ze specifikace, 18 oprávnění, matice, vlastní role (vytvoření z existující, úprava, smazání) |
| Uživatelé | ✅ | Přidání podle e-mailu, změna role, odebrání, **klientský přístup** (člen omezený na jednoho klienta) |
| Klienti | ✅ | CRUD, archivace, kontaktní osoby, areály |
| Objekty | ✅ | Hierarchie klient → areál → budova → podlaží → místnost; karta budovy (všechna pole ze spec. kromě fází 2–3), vytvoření, úprava s důvodem změny, archivace, obnovení, duplikace, trvalé smazání (jen archivované + `objects.delete`), filtry, stránkování, export CSV/JSON |
| Dokumentové centrum | ✅ | Nahrání (max. 50 MB, whitelist MIME, SHA-256), 17 kategorií, složky (strom), štítky, fulltext (tsvector), vazba na budovu/klienta, platnost, náhled PDF/obrázků, verze, schvalovací stav (koncept → rozpracovaný → ke schválení → schválený; schválení jen s `documents.approve`, vynuceno triggerem), koš a obnova, trvalé smazání, hromadné stažení ZIP |
| Dashboard | ✅ | Ukazatele ze skutečných dat, filtr klienta a období, graf nahraných dokumentů, lhůty dokumentů (90 dnů), rozložení dle kategorií a typů, objekty s GPS, poslední aktivity |
| Auditní historie | ✅ | Trigger na 13 tabulkách: autor, čas, důvod (volitelný), původní a nová hodnota, změněná pole |
| Globální vyhledávání + command palette | ✅ | Ctrl+K nebo `/`, výsledky přes RLS |
| Evacuation Simulation | ✅ (prototyp) | Simulátor je vložený přímo do stránky (bez iframe): styly omezené na `.pyron-sim` a napojené na barvy design systému (světlý/tmavý režim), akce v liště PYRONu, scénáře se ukládají k budově do DB. Sestavení: `node scripts/build-sim.mjs` ze zdroje `public/legacy/evakuace`. **Výsledky jsou orientační** |
| Layout | ✅ | Sbalitelný sidebar, horní lišta, výběr organizace, drobečková navigace, světlý/tmavý režim, responzivní (telefon: výsuvné menu) |

Navigace zobrazuje jen implementované moduly, ke kterým má uživatel oprávnění. Neimplementované části nejsou v menu jako nefunkční odkazy; karta budovy je uvádí jako „připravované části“ s číslem fáze.

## 4. Databázové změny

- `db/local/000_supabase_shim.sql` – **jen lokálně**: schéma `auth`, `auth.users`, `auth.uid()`, role `anon/authenticated/service_role`, aplikační role `pyron_app`.
- `supabase/migrations/20261221000100_core_platform.sql` – tabulky `profiles, organizations, permissions, roles, role_permissions, organization_members, clients, contacts, sites, buildings, floors, rooms, documents, document_versions, evacuation_scenarios, audit_logs`; funkce `is_member, has_perm, client_scope_ok, create_organization, add_member_by_email, my_permissions, org_members`; triggery auditu, `updated_at`, dědění klienta budovy, ochrana schválení dokumentu; RLS politiky; výchozí role a oprávnění.
- Konzistence organizace je zajištěna složenými cizími klíči `(id, organization_id)` – záznam nelze navázat na rodiče z jiné organizace.

## 5. Výsledky testů (21. 12. 2026)

| Test | Výsledek |
|---|---|
| `npm run typecheck` (tsc strict) | ✅ bez chyb |
| `npm run build` (produkční build Next.js) | ✅ |
| `npm test` – RLS v DB: izolace organizací, cizí klíč přes organizace, Viewer bez zápisu, klientský přístup, schválení jen s oprávněním, audit s autorem, anon bez přístupu | ✅ 1/1 (7 scénářů) |
| `npm run test:e2e` – Playwright, 16 kroků: registrace a validace, organizace, klient, areál, kontakt, budova s validací, úprava s důvodem, podlaží/místnosti, historie, dokument (nahrání, podepsaný odkaz, zfalšovaný podpis → 403, schválení, verze), fulltext, ZIP, vyhledávání, CSV, dashboard, duplikace, archivace, uložení scénáře simulátoru, Viewer v cizí organizaci (nevidí data, export 403, nemá tlačítka), tmavý režim, mobil bez vodorovného přetečení (4 stránky), odhlášení | ✅ |
| Kontrola chyb v konzoli prohlížeče během E2E | ✅ žádné |

Neověřeno: skutečná Supabase instance, reálná GPU / prohlížeče mimo Chromium, náhled PDF v headless prohlížeči (vestavěný prohlížeč PDF se v headless režimu nevykresluje), zátěžové testy.

## 6. Známé chyby a omezení

- **Next.js 15.5:** globální `loading.tsx` způsoboval, že akce s revalidací zůstala viset ve stavu „Ukládám…“. Odstraněno; přesměrování po akcích řídí klient (`{ redirect }`), odhlášení a přepnutí organizace jsou formulářové route handlery s kontrolou původu.
- U stránek s neexistujícím/cizím záznamem vrací server kvůli streamování stav 200 se stránkou „nenalezeno“ (data se nezobrazí).
- Limit pokusů o přihlášení je v paměti jedné instance – pro více instancí nahradit sdíleným úložištěm.
- Pozvánky e-mailem nejsou (chybí e-mailová integrace) – kolega se musí nejdřív zaregistrovat.
- Mapa portfolia: zatím jen odkazy na OpenStreetMap (bez mapové knihovny).
- Smazané dokumenty: soubory zůstávají v úložišti (auditní stopa); úklid má řešit politika uchovávání dat (Fáze 7).
- Evakuační simulátor: zjednodušený agentní model, jedno patro na výpočet, **nesmí sloužit k odbornému posouzení**.

## 7. Externí závislosti (chybí / nutno doplnit)

| Závislost | Stav | Co je potřeba |
|---|---|---|
| Supabase projekt | ❌ nezaložen – organizace má vyčerpaný limit 2 bezplatných projektů | Upgrade na Pro, nebo pozastavit jiný projekt; pak `docs/SUPABASE.md` |
| GitHub `Reki512/Pyron` | ❌ push z této relace zamítnut (403) | Povolit repozitář pro Claude, nebo pushnout z `Pyron.bundle` |
| E-mailová služba | ❌ | Pozvánky, notifikace (Fáze 2/7) |
| FDS / výpočetní worker | ❌ | Fáze 4 – CFD jen přes ověřené jádro, žádné fiktivní výsledky |
| Normové podklady (ČSN) | ❌ | Fáze 5 – výpočty PBŘ budou neaktivní, dokud nebudou oprávněně získané podklady |
| IFC parser | ❌ | Fáze 3 |

## 8. Stav odborné validace

Žádný modul neprovádí odborný výpočet požární bezpečnosti. Evakuační prototyp je označen jako orientační všude, kde se zobrazuje. Žádné normové hodnoty nebyly vymyšleny.

## 9. Další kroky (plán)

**Fáze 2 – Fire Safety Management:** evidence zařízení (karta zařízení, QR štítky), kontroly a revize (šablony, checklisty, protokoly, životní cyklus Naplánováno → … → Archivováno), závady (workflow Nová → … → Uzavřená), Risk Center (konfigurovatelná matice), kalendář a úkoly, notifikační centrum.
Potom Fáze 3 (2D/3D Model Studio na společném datovém modelu budovy), 4 (simulační infrastruktura + FDS), 5 (PBŘ Studio), 6 (CRM, portál), 7 (PWA, offline, integrace, předplatné).

## 10. Produkční nasazení (21. 12. 2026)

| Část | Stav |
|---|---|
| Aplikace | https://pyron-app.netlify.app (Netlify, Next.js Runtime, automatické nasazení z `Reki512/pyron`, větev `main`) |
| Databáze | Supabase projekt `pyron` (eu-central-1), migrace `core_platform_1–3` + `supabase_integration_auth_storage` |
| Spojení | Supavisor pooler (transakční režim, port 6543), role `pyron_app` bez vlastních práv → `set local role authenticated` + `request.jwt.claims` |
| Přihlášení | Supabase Auth (heslo); access a refresh token v httpOnly cookies, obnova v middleware, ověření podpisu přes JWKS |
| Soubory | Supabase Storage, privátní bucket `documents`; nahrání přímo z prohlížeče přes podepsanou adresu, stažení přes podepsané odkazy (5 min) |
| Ověřeno | `/api/health` → databáze OK; přihlašovací stránka se načítá |
| Neověřeno | registrace a celý průchod na produkci (vyžaduje e-mail člena týmu Supabase, viz níže) |

Omezení:
- Výchozí e-mailová služba Supabase posílá potvrzovací e-maily jen členům týmu projektu a má nízký limit. Pro registraci klientů je potřeba vlastní SMTP (Supabase → Authentication → Emails → SMTP Settings).
- Funkce Netlify běží v us-east-2, databáze ve Frankfurtu. Každý dotaz má delší latenci; zvážit přesun funkcí do regionu eu-central-1.
- Proměnná `DATABASE_URL` je na bezplatném plánu Netlify uložená jako běžná (ne tajná) proměnná.
