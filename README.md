# PYRON – Fire Safety Management & Simulation Platform

Webová platforma pro správu požární ochrany budov: evidence, kontroly, závady, rizika, dokumentace, 2D/3D půdorysy, simulace požáru (NIST FDS) a evakuace, PBŘ, školení, zakázky a klientský portál.

- Aplikace: https://pyron-app.netlify.app
- Stav, testy a omezení: [PYRON_IMPLEMENTATION.md](PYRON_IMPLEMENTATION.md)
- Manuál: v aplikaci pod **Nápověda**, nebo [PDF pro tým](public/manual/PYRON-manual.pdf) a [PDF pro klienty](public/manual/PYRON-manual-klient.pdf)
- Připojení výpočtů FDS: [worker/README.md](worker/README.md)
- Produkční databáze: [docs/SUPABASE.md](docs/SUPABASE.md)

## Spuštění lokálně

Potřebujete Node.js 20+ a PostgreSQL 15+.

```bash
npm install
cp .env.example .env.local        # doplňte SESSION_SECRET a FILE_SIGNING_SECRET (min. 32 znaků)
createdb -h 127.0.0.1 -p 54322 -U postgres pyron
npm run db:migrate
npm run db:seed                   # volitelně ukázková data (jen lokálně)
npm run build && npm start        # http://localhost:3000
```

## Příkazy

| Příkaz | Účel |
|---|---|
| `npm test` | jednotkové testy, RLS a databázová logika |
| `npm run test:e2e`, `node tests-e2e/moduly.mjs` | průchod aplikací v prohlížeči (Playwright) |
| `npm run worker` | výpočetní worker FDS |
| `npm run build:sim` | sestavení evakuačního simulátoru |
| `npm run manual:shots`, `npm run build:manual` | snímky a PDF manuálu |

## Struktura

| Cesta | Obsah |
|---|---|
| `src/app` | stránky a API |
| `src/lib` | databáze, oprávnění, moduly, výpočty, dokumenty, manuál |
| `src/components` | rozhraní; `studio` 2D/3D a simulace, `field` režim V terénu |
| `supabase` | migrace a nastavení úložiště |
| `worker` | worker pro FDS |

## Důležité omezení

Simulace a výpočty nenahrazují odborné posouzení a nedokládají soulad s předpisy.

## Licence třetích stran

Inter (SIL OFL 1.1), Three.js, Next.js, React, pg, zod, jose, pdfkit, qrcode, jsQR, dxf-parser (MIT), pdf.js (Apache-2.0), web-ifc (MPL-2.0), Leaflet (BSD-2), lucide-react (ISC). Mapové podklady © OpenStreetMap. FDS je software amerického institutu NIST a není součástí repozitáře.
