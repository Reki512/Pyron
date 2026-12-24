// End-to-end test Fáze 1 (Playwright). Předpoklad: běžící server (BASE_URL) a databáze s migracemi.
// Spuštění: BASE_URL=http://127.0.0.1:3000 SHOTS=./shots node tests-e2e/run.mjs
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const SHOTS = process.env.SHOTS || '';
const sfx = Date.now().toString(36);
const errors = [];
const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true }); } };
const step = (m) => console.log('•', m);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_TUNNEL|ERR_INTERNET|status of 40[34]/.test(m.text())) errors.push('console: ' + m.text()); });

try {
// Testovací PDF
const pdfPath = `/tmp/pyron-e2e-${sfx}.pdf`;
{ const p2 = await browser.newPage(); await p2.setContent('<h1>Požárně bezpečnostní řešení – testovací soubor</h1><p>Vygenerováno testem.</p>'); await p2.pdf({ path: pdfPath, format: 'A4' }); await p2.close(); }

step('Registrace a založení organizace');
await page.goto(BASE + '/registrace');
await shot(page, '01-registrace');
await page.fill('#f-name', 'Test Admin');
await page.fill('#f-email', `admin-${sfx}@test.local`);
await page.fill('#f-password', 'kratke');
await page.click('button[type=submit]');
await page.waitForSelector('.err');
assert.match(await page.textContent('.err'), /10 znaků/);
await page.fill('#f-password', 'BezpecneHeslo123');
await page.click('button[type=submit]');
await page.waitForURL('**/zalozit-organizaci');
await page.fill('#f-name', 'Ukázková organizace (test)');
await page.fill('#f-ico', '12345678');
await page.click('button[type=submit]');
await page.waitForURL('**/prehled');
await page.waitForSelector('text=Začněte s PYRONem');
await shot(page, '02-dashboard-prazdny');

step('Klient, areál, kontakt');
await page.goto(BASE + '/klienti?novy=1');
await page.fill('#f-name', 'Ukázkový klient s.r.o.');
await page.fill('#f-ico', '87654321');
await page.fill('#f-email', 'spatny-email');
await page.click('form button[type=submit]');
await page.waitForSelector('text=Neplatný e-mail');
await page.fill('#f-email', 'info@ukazka.test');
await page.click('form button[type=submit]');
await page.waitForURL(/\/klienti\/[0-9a-f-]{36}$/);
const clientUrl = page.url();
await page.click('summary:has-text("Nový areál")');
await page.fill('form:has(input[name=client]) #f-name >> nth=0', 'Areál Sever');
await page.click('button:has-text("Přidat areál")');
await page.waitForSelector('text=Areál Sever');
await page.click('summary:has-text("Nový kontakt")');
await page.fill('#f-full_name', 'Jana Nováková');
await page.click('button:has-text("Přidat kontakt")');
await page.waitForSelector('text=Jana Nováková');
await shot(page, '03-klient');

step('Budova (validace, uložení, úprava s důvodem)');
await page.click('a:has-text("Nová budova")');
await page.waitForURL('**/objekty/novy**');
await page.fill('#f-name', 'Administrativní budova A');
await page.fill('#f-address', 'Testovací 1, Praha');
await page.fill('#f-gps_lat', '50,0875');
await page.selectOption('#f-building_type', 'Administrativní');
await page.fill('#f-year_built', '3000');
await page.click('button:has-text("Vytvořit budovu")');
await page.waitForSelector('text=Zadejte celé číslo 1000–2100');
await page.waitForSelector('text=Zadejte obě souřadnice, nebo žádnou');
await page.fill('#f-year_built', '1998');
await page.fill('#f-gps_lng', '14,4213');
await page.fill('#f-floors_above', '4');
await page.fill('#f-floor_area_m2', '2 450,5');
await page.fill('#f-capacity_persons', '180');
await page.click('button:has-text("Vytvořit budovu")');
await page.waitForURL(/\/objekty\/[0-9a-f-]{36}$/);
const bUrl = page.url(), bId = bUrl.split('/').pop();
await page.waitForSelector('text=2 450,5 m²');
await shot(page, '04-budova');
await page.click('a:has-text("Upravit")');
await page.fill('#f-capacity_persons', '200');
await page.fill('#f-reason', 'Aktualizace podle kolaudace');
await page.click('button:has-text("Uložit změny")');
await page.waitForURL(bUrl);

step('Podlaží a místnosti');
await page.goto(bUrl + '?tab=podlazi');
await page.click('button:has-text("Přidat podlaží")');
await page.waitForSelector('h2:has-text("1. NP")');
await page.fill('form:has(button:has-text("Přidat podlaží")) #f-name', '2. NP');
await page.fill('form:has(button:has-text("Přidat podlaží")) #f-level', '1');
await page.click('button:has-text("Přidat podlaží")');
await page.waitForSelector('text=Podlaží s tímto číslem už v budově existuje');
await page.fill('form:has(button:has-text("Přidat podlaží")) #f-level', '2');
await page.click('button:has-text("Přidat podlaží")');
await page.waitForSelector('h2:has-text("2. NP")');
await page.fill('form:has(button:has-text("Přidat místnost")) #f-code', '1.01');
await page.fill('form:has(button:has-text("Přidat místnost")) #f-name', 'Kancelář');
await page.fill('form:has(button:has-text("Přidat místnost")) #f-area_m2', '24,5');
await page.click('button:has-text("Přidat místnost")');
await page.waitForSelector('td:has-text("Kancelář")');
await shot(page, '05-podlazi');

step('Historie změn budovy (autor, důvod, původní → nová hodnota)');
await page.goto(bUrl + '?tab=historie');
await page.waitForSelector('text=Důvod: Aktualizace podle kolaudace');
assert.ok(await page.isVisible('text=Kapacita osob: 180'));
await shot(page, '06-historie');

step('Dokument: nahrání, náhled, schválení, nová verze, koš');
await page.goto(BASE + `/dokumenty?nahrat=1&budova=${bId}`);
await page.setInputFiles('#f-file', pdfPath);
await page.fill('#f-title', 'PBŘ – Administrativní budova A');
await page.selectOption('#f-category', 'pbr');
await page.fill('#f-folder', 'PBŘ/2026');
await page.fill('#f-tags', 'pbr, stavba');
await page.fill('#f-valid_until', new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10));
await page.click('button:has-text("Nahrát dokument")');
await page.waitForURL(/\/dokumenty\/[0-9a-f-]{36}$/);
const dUrl = page.url();
await page.waitForSelector('iframe[title^="Náhled"]');
const src = await page.getAttribute('iframe[title^="Náhled"]', 'src');
const fileResp = await page.request.get(BASE + src);
assert.equal(fileResp.status(), 200); assert.equal(fileResp.headers()['content-type'], 'application/pdf');
const bad = await page.request.get(BASE + src.replace(/sig=[^&]+/, 'sig=AAAA'));
assert.equal(bad.status(), 403, 'zfalšovaný podpis musí být odmítnut');
await shot(page, '07-dokument');
await page.click('button:has-text("Odeslat ke schválení")');
await page.waitForSelector('.badge:has-text("Ke schválení")');
await page.click('button:has-text("Schválit")');
await page.waitForSelector('.badge:has-text("Schválený")');
await page.goto(dUrl + '?tab=verze');
await page.setInputFiles('#f-file', pdfPath);
await page.fill('#f-note', 'Oprava');
await page.click('button:has-text("Nahrát novou verzi")');
await page.waitForSelector('td:has-text("v2")');
await page.waitForSelector('.badge:has-text("Rozpracovaný")');

step('Seznam dokumentů, fulltext, ZIP');
await page.goto(BASE + '/dokumenty?q=stavba');
await page.waitForSelector('a:has-text("PBŘ – Administrativní budova A")');
await shot(page, '08-dokumenty');
await page.check('input[name=id]');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Stáhnout vybrané")')]);
const zp = await dl.path(); const zb = fs.readFileSync(zp);
assert.equal(zb.readUInt32LE(0), 0x04034b50, 'ZIP hlavička');

step('Globální vyhledávání (API + paleta)');
const sr = await page.request.get(BASE + '/api/search?q=Administrativn');
const sj = await sr.json(); assert.ok(sj.hits, 'search: ' + sr.status() + ' ' + JSON.stringify(sj)); assert.ok(sj.hits.some((h) => h.group === 'Objekty'));
await page.goto(BASE + '/prehled');
await page.waitForLoadState('networkidle');
await page.keyboard.press('Control+k');
await page.fill('.palette input', 'Administrativní');
await page.waitForSelector('.palette li button:has-text("Administrativní budova A")');
await shot(page, '09-paleta');
await page.keyboard.press('Escape');

step('Export CSV');
const csv = await page.request.get(BASE + '/api/export/objekty?format=csv');
assert.equal(csv.status(), 200); assert.match(await csv.text(), /Administrativní budova A/);

step('Dashboard s daty');
await page.goto(BASE + '/prehled');
await page.waitForSelector('.kpis a[href="/objekty"]');
await shot(page, '10-dashboard');

step('Duplikace a archivace budovy');
await page.goto(bUrl);
await page.click('summary:has-text("Další")'); await page.click('button:has-text("Duplikovat")');
await page.click('.dialog button:has-text("Vytvořit kopii")');
await page.waitForSelector('h1:has-text("(kopie)")');
await page.click('summary:has-text("Další")'); await page.click('button:has-text("Archivovat")');
await page.click('.dialog button:has-text("Archivovat")');
await page.waitForSelector('.badge:has-text("Archivováno")');

step('Evakuační studio: uložení scénáře do databáze');
await page.goto(BASE + `/studio/evakuace?budova=${bId}`);
await page.waitForSelector('.pyron-sim #demoBtn');
await page.waitForFunction(() => !!window.__pyronSim);
await page.click('.pyron-sim #demoBtn');
await page.waitForTimeout(800);
await page.click('button:has-text("Spustit simulaci")');
await page.waitForTimeout(1500);
await shot(page, '11a-studio-nativni');
await page.click('button:has-text("Uložit scénář")');
await page.waitForURL(/scenar=/, { timeout: 15000 });
await page.goto(BASE + '/studio/evakuace');
await page.waitForSelector('td:has-text("154")');
await shot(page, '11-studio');

step('Role: druhý uživatel jako Viewer, izolace jiné organizace');
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p2 = await ctx2.newPage();
await p2.goto(BASE + '/registrace');
await p2.fill('#f-name', 'Test Viewer'); await p2.fill('#f-email', `viewer-${sfx}@test.local`); await p2.fill('#f-password', 'BezpecneHeslo123');
await p2.click('button[type=submit]'); await p2.waitForURL('**/zalozit-organizaci');
await p2.fill('#f-name', 'Cizí organizace (test)'); await p2.click('button[type=submit]'); await p2.waitForURL('**/prehled');
await p2.goto(bUrl);
// Se streamováním (loading.tsx) vrací Next stav 200, rozhodující je, že se data nezobrazí.
assert.equal(await p2.isVisible('h1:has-text("Administrativní budova A")'), false, 'cizí budova musí být nedostupná');
await p2.waitForSelector('text=Stránka nenalezena');
const s2 = await (await p2.request.get(BASE + '/api/search?q=Administrativn')).json(); assert.equal(s2.hits.length, 0);
await page.goto(BASE + '/nastaveni/uzivatele');
await page.fill('#f-email', `viewer-${sfx}@test.local`);
await page.selectOption('#f-role', { label: 'Čtenář' });
await page.click('button:has-text("Přidat uživatele")');
await page.waitForSelector(`text=viewer-${sfx}@test.local`);
await shot(page, '12-uzivatele');
await page.goto(BASE + '/nastaveni/role'); await shot(page, '13-role');
// viewer přepne organizaci
await p2.goto(BASE + '/prehled');
await p2.click('button[aria-haspopup=menu]:has-text("Cizí organizace")');
await p2.click('button[role=menuitem]:has-text("Ukázková organizace")');
await p2.waitForURL('**/prehled');
await p2.goto(BASE + '/objekty');
assert.equal(await p2.isVisible('a:has-text("Nová budova")'), false, 'viewer nesmí vidět vytvoření');
await p2.goto(BASE + '/objekty?archiv=1');
await p2.waitForSelector('a:has-text("Administrativní budova A")');
const csv2 = await p2.request.get(BASE + '/api/export/objekty?format=csv'); assert.equal(csv2.status(), 403);

step('Jen světlý vzhled a mobil');
await page.goto(BASE + '/prehled');
if (await page.locator('button[aria-label*="režim"]').count()) throw new Error('Přepínač vzhledu má být odstraněný');
const mctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
await mctx.addCookies((await ctx.cookies()));
const mp = await mctx.newPage();
mp.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
for (const [u, n] of [['/prehled', 'm1-dashboard'], ['/objekty', 'm2-objekty'], [bUrl.replace(BASE, '').replace(bId, bId), 'm3-budova'], ['/dokumenty', 'm4-dokumenty']]) {
  await mp.goto(BASE + u); await mp.waitForLoadState('networkidle');
  const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(sw <= 392, `${u}: vodorovné přetečení ${sw}px`);
  await shot(mp, n);
}
await mp.click('button[aria-label="Otevřít menu"]'); await mp.waitForTimeout(300); await shot(mp, 'm5-menu');

step('Odhlášení');
await page.click('button[aria-label="Uživatelský účet"]');
await page.click('button[role=menuitem]:has-text("Odhlásit se")');
await page.waitForURL('**/prihlaseni');
await shot(page, '15-prihlaseni');

} catch (e) {
  let k = 0; for (const c of browser.contexts()) for (const pg of c.pages()) { console.error('stránka', k, pg.url()); await pg.screenshot({ path: (SHOTS || '/tmp') + `/FAIL-${k++}.png`, fullPage: true }).catch(() => {}); }
  console.error('URL při selhání:', page.url()); console.error(errors.join('\n')); throw e;
}
await browser.close();
if (errors.length) { console.error('Chyby v prohlížeči:\n' + errors.join('\n')); process.exit(1); }
console.log('✓ E2E Fáze 1 prošel');
