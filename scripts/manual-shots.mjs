// Snímky obrazovek do manuálu (public/manual/*.jpg). Vyžaduje spuštěnou aplikaci s ukázkovými daty (npm run db:seed) a Playwright.
// Použití: MANUAL_URL=http://localhost:3000 node scripts/manual-shots.mjs [jméno,jméno]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const B = process.env.MANUAL_URL || 'http://localhost:3000', out = path.resolve(import.meta.dirname, '../public/manual'); fs.mkdirSync(out, { recursive: true }); const only = (process.argv[2] || '').split(',').filter(Boolean);
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (who, phone) => { const p = await (await br.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1360, height: 850 }, deviceScaleFactor: 1.5 })).newPage(); await p.goto(B + '/prihlaseni'); await p.fill('#f-email', who + '@pyron.test'); await p.fill('#f-password', process.env.SEED_PASSWORD || 'DemoHeslo2026'); await p.click('button[type=submit]'); await p.waitForURL((u) => !u.pathname.includes('prihlas')); return p; };
const first = async (p, list, i = 0) => { await p.goto(B + list); const h = await p.locator('table a.rowlink, table td a').nth(i).getAttribute('href'); return h; };
const S = []; const add = (name, who, url, act, wait = 700) => S.push({ name, who, url, act, wait });
add('prehled', 'demo', '/prehled'); add('hledani', 'demo', '/prehled', async (p) => { await p.keyboard.press('Control+k'); await p.keyboard.type('hasicí', { delay: 40 }); await p.waitForTimeout(900); });
add('budova', 'demo', (p) => first(p, '/objekty')); add('zarizeni', 'demo', (p) => first(p, '/zarizeni')); add('kontrola', 'demo', (p) => first(p, '/kontroly')); add('zavada', 'demo', (p) => first(p, '/zavady')); add('rizika', 'demo', '/rizika/matice'); add('kalendar', 'demo', '/kalendar');
const bud = async (p) => (await first(p, '/objekty')).split('/').pop();
add('pudorys', 'demo', async (p) => `/studio/pudorys?budova=${await bud(p)}`, async (p) => { await p.locator('[role=tab]:has-text("1. NP"), button:has-text("1. NP"), a:has-text("1. NP")').first().click().catch(() => {}); await p.waitForTimeout(1500); }, 2000);
add('model3d', 'demo', async (p) => `/studio/3d?budova=${await bud(p)}`, null, 5000); add('dvojce', 'demo', async (p) => `/studio/dvojce?budova=${await bud(p)}`, null, 5000);
const link = (p, sel) => p.locator(sel).first().getAttribute('href');
add('pozar-scenar', 'demo', async (p) => { await p.goto(B + '/studio/pozar'); return link(p, 'main a[href*="/scenar/"]'); }, null, 1500);
add('pozar-vysledek', 'demo', async (p) => { await p.goto(B + '/studio/pozar'); return link(p, 'main a[href*="/uloha/"]'); }, async (p) => { await p.locator('.fp-ctl input[type=range]').fill('45'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(900); }, 3000);
add('evakuace', 'demo', async (p) => { await p.goto(B + '/studio/evakuace'); return link(p, 'table a[href*="scenar="]'); }, async (p) => { await p.locator('button.btn.primary:has-text("Spustit simulaci")').click(); await p.waitForTimeout(2500); }, 3500);
add('pbr', 'demo', (p) => first(p, '/pbr')); add('dokumenty', 'demo', '/dokumenty'); add('skoleni', 'demo', '/academy/prehled'); add('nabidka', 'demo', (p) => first(p, '/nabidky')); add('uzivatele', 'demo', '/nastaveni/uzivatele'); add('integrace', 'demo', '/integrace');
add('teren', 'technik', '/teren', null, 1500); add('portal', 'klient', '/portal');
const ses = {}; for (const s of S) { if (only.length && !only.includes(s.name)) continue; const phone = s.who !== 'demo'; const p = ses[s.who] ||= await open(s.who, phone); const u = typeof s.url === 'function' ? await s.url(p) : s.url; if (!u) { console.log('✗', s.name, 'chybí data'); continue; } await p.goto(B + u); await p.waitForTimeout(s.wait); if (s.act) await s.act(p); await p.screenshot({ path: path.join(out, s.name + '.jpg'), type: 'jpeg', quality: 78 }); console.log('✓', s.name, u); }
await br.close();
