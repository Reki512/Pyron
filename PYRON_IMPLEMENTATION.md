# PYRON – stav implementace

Platforma: **PYRON – Fire Safety Management & Simulation Platform**. Specifikace: master prompt (39 oddílů, 7 fází).
Poslední aktualizace: 24. 12. 2026. Dodané jsou všechny fáze v rozsahu níže. Co chybí nebo není připojené, je v části 7 a 8.

## 1. Výchozí stav a rozhodnutí

Původní aplikace byla jedna statická stránka (editor půdorysu a orientační evakuační simulace) s daty v prohlížeči. Simulátor je zachovaný jako modul, vše ostatní je nové. Původní verze je v `public/legacy/evakuace`.

## 2. Architektura

| Vrstva | Technologie |
|---|---|
| Aplikace | Next.js 15.5 (App Router), React 19, TypeScript strict, Server Actions |
| Databáze | PostgreSQL (Supabase, PG 17), migrace v `supabase/migrations`, jen Supabase: `supabase/platform` |
| Oprávnění | RBAC v databázi a **Row Level Security** na všech tabulkách; UI oprávnění jen zrcadlí |
| Přihlášení | Supabase Auth, tokeny v httpOnly cookies; lokálně vlastní adaptér |
| Soubory | Supabase Storage, privátní bucket, přímé nahrávání přes podepsané adresy |
| Moduly | Deklarativní definice v `src/lib/modules.ts` → seznam, filtr, formulář, detail, kanban, import, export |
| Dokumenty | Vlastní generátor PDF (pdfkit), DOCX a XLSX v `src/lib/doc` |
| 3D | Three.js, web-ifc, vlastní low-poly modely (`src/components/studio/lowpoly.ts`) |
| CFD | NIST FDS na počítači uživatele přes `worker/pyron-worker.mjs` |
| Terén | PWA, service worker, IndexedDB, fronta změn (`/api/sync`) |

Každý dotaz běží v transakci pod rolí `authenticated` s identitou uživatele. Aplikační role `pyron_app` sama na tabulky nevidí. Přístup strojů (worker, brány, plánovač, kalendář) jde přes funkce `SECURITY DEFINER`, které ověřují otisk tokenu.

## 3. Moduly

| Fáze | Modul | Co umí |
|---|---|---|
| 1 | Core | registrace, organizace, role a oprávnění, klientský přístup, klienti, areály, budovy, podlaží, místnosti, dokumenty (verze, schvalování, platnost, koš, vazba na zařízení, potvrzení seznámení), dashboard, historie změn, hledání |
| 2 | Požární ochrana | zařízení a QR štítky, import CSV, kontroly s checklisty a protokoly, závady s řízeným postupem, rizika s vlastní metodikou a maticí, incidenty, evakuační cvičení, kalendář (i odběr ICS), úkoly s opakováním, oznámení |
| 3 | 2D/3D studio | editor půdorysu (podklad PDF, obrázek, SVG, DXF; měřítko, vrstvy, verze, knihovna vybavení a osob), 3D model, řez, měření, průchod, import IFC, GLB, OBJ, FBX, STL, PLY, XYZ, porovnání verzí BIM, digitální dvojče |
| 4 | Simulace | scénáře FDS z půdorysu, fronta a worker, průběh, zastavení, přehrání řezů ve 2D a 3D, meze zadané uživatelem, porovnání scénářů, report; evakuační simulátor; společná časová osa požáru a evakuace; import výsledku z jiného programu |
| 5 | PBŘ | oddíly podle § 41 vyhlášky 246/2001 Sb., úplnost, 10 obecných výpočtů s uvedeným zdrojem, tabulky z evidence, PDF a DOCX, materiály, legislativa |
| 6 | Obchod a portál | zakázky (kanban), nabídky, smlouvy, faktury (QR platba, ISDOC, úhrady), hodiny a marže, vytížení, klientský portál, zaměstnanci, školení, testy, certifikáty |
| 7 | Provoz | režim V terénu offline, integrace, tarify a limity, správa platformy, vlastní pole a kategorie, export všech dat, uchovávání dat, API pro brány |
| | Nápověda | manuál v aplikaci (`/napoveda`) s hledáním a tlačítkem ke stránce, PDF pro tým a pro klienty. Zdroj: `src/lib/manual.ts` |

## 4. Databáze

- `20261221000100_core_platform.sql`: jádro.
- `20261223000200_modules.sql`: tabulky modulů, české názvy rolí, vlastní kategorie, vazba dokument → zařízení.
- `20261223000300_modules_logic.sql`: triggery (číslování, stavové automaty, termíny, oznámení, limity, audit), RLS politiky, funkce pro stroje.
- `supabase/platform/storage_and_cron.sql`: jen Supabase, oprávnění k souborům a hodinová údržba (pg_cron).

Migrace jen přidávají. Ověřeno na prázdné databázi i na databázi s daty z fáze 1.

## 5. Testy (24. 12. 2026)

| Test | Výsledek |
|---|---|
| `npm run typecheck`, `npm run build` | bez chyb |
| `npm test` (výpočty proti referenčním příkladům, generátor FDS, čtení výsledků, RLS, stavové automaty, limity, stroje) | vše prošlo |
| `npm run test:e2e` (jádro) a `node tests-e2e/moduly.mjs` (moduly, portál, offline synchronizace) | vše prošlo |
| Průchod všech odkazů: tým 1440 px, technik 390 px, klient 1440 a 390 px | bez nefunkčních odkazů a vodorovného přetečení |
| Skutečný výpočet FDS 6.10.1 na Linuxu: jedno podlaží, dvě podlaží na dvou sítích (MPI), větrání bez požáru, zastavení během výpočtu | dokončeno, výsledky se přehrávají |

**Neověřeno:** worker na Windows, uložení videa, import IFC, GLB a FBX se skutečnými projekty (OBJ ověřen), Safari a Firefox, skutečné brány EPS a BMS, odesílání e-mailů, zátěž.

## 6. Známé chyby a omezení

- Při sestavování půdorysu nebo evakuace se ojediněle objevila chyba hydratace React #418. Stránka se sama zotavila, příčina není zjištěná.
- Neexistující záznam vrací kvůli streamování stav 200 se stránkou „nenalezeno“.
- Evakuační model je orientační: mřížka 0,25 m, každé podlaží zvlášť, bez validace.
- Není dvoufázové ověření, push oznámení a jiný jazyk než čeština.
- Funkce Netlify běží v USA a databáze ve Frankfurtu, stránky se proto načítají pomaleji.

## 7. Externí závislosti

| Závislost | Stav | Co je potřeba |
|---|---|---|
| FDS | připravené | počítač s FDS a spuštěným workerem, viz `worker/README.md` |
| Kalendáře (Google, Outlook, iPhone) | funkční | každý si zapne odběr |
| Účetnictví | export ISDOC | přímé napojení vyžaduje API konkrétního programu |
| E-mail | nepřipojeno | SMTP v Supabase (přihlašovací e-maily), `RESEND_API_KEY` a `EMAIL_FROM` (oznámení) |
| EPS, BMS, IoT | rozhraní hotové | brána, která umí HTTPS POST; jen příjem stavů |
| Platební brána | nepřipojeno | poskytovatel, smlouva a ceny tarifů |
| DWG | nepodporováno | převod do DXF; přímý převod vyžaduje licencovaný nástroj |
| ČSN 73 08xx | neaktivní | oprávněně získané normy a odborník, který výpočty ověří |

## 8. Odborná validace

Žádný výstup nebyl odborně validován. Výpočty PBŘ jsou obecné vzorce ověřené proti vlastním příkladům z uvedených zdrojů, ne proti normám ČSN. Aplikace nenavrhuje normové hodnoty, meze ani lhůty. Výsledky FDS závisí na vstupech a síti, scénář musí ověřit kvalifikovaný odborník.

## 9. Nasazení

https://pyron-app.netlify.app, automaticky z větve `main`. Databáze Supabase `pyron` (eu-central-1). Vše běží na bezplatných tarifech; limity, postup a proměnné: `docs/SUPABASE.md`.
