/**
 * Vzorový třípodlažní rodinný dům (11 × 9 m). Fiktivní příklad pro vyzkoušení půdorysů, 3D, dvojčete a evakuace;
 * není to podklad pro posouzení. Souřadnice v metrech, osa y dolů, ulice je dole (y = 9).
 */
import { area, type El, type P } from './plan';
export const SAMPLE_NAME = 'Rodinný dům (ukázka)', SAMPLE_CLIENT = 'Ukázky', SAMPLE_SITE = 'Vzorové objekty';
export type SampleRoom = { id: string; code: string; name: string; persons: number; area: number };
export type SampleFloor = { level: number; name: string; height: number; area: number; els: El[]; rooms: SampleRoom[] };
const W = 11, D = 9, L = 4.2, R = 6.8, T = 2.1;
/** Schodišťové rameno 0,9 × 3,6 m u pravé stěny haly; na všech podlažích stejné místo. */
const ST = { x: 6.24, y: 4, w: 0.9, d: 3.6 }, S0 = ST.y - ST.d / 2, S1 = ST.y + ST.d / 2;

function kit(n: number) {
  let i = 0; const els: El[] = [], rooms: SampleRoom[] = []; const id = (k: string) => `rd${n}-${k}${++i}`;
  const wall = (a: P, b: P, th: number, kind: 'stena' | 'pricka') => { els.push({ id: id('w'), layer: 'konstrukce', type: 'wall', a, b, th, kind }); };
  const door = (x: number, y: number, rot: number, w = 0.8, kind: 'dvere' | 'pozarni' | 'vychod' = 'dvere', name?: string) => { els.push({ id: id('d'), layer: 'otvory', type: 'door', x, y, rot, w, h: T, kind, ...(name ? { name } : {}) }); };
  const win = (x: number, y: number, rot: number, w: number, h = 1.4, sill = 0.9, name?: string) => { els.push({ id: id('o'), layer: 'otvory', type: 'window', x, y, rot, w, h, sill, kind: 'okno', ...(name ? { name } : {}) }); };
  const room = (name: string, pts: P[], persons = 0) => { const r = id('r'); els.push({ id: r, layer: 'mistnosti', type: 'room', pts, name, ...(persons ? { persons } : {}) }); rooms.push({ id: r, code: `${n}.${String(rooms.length + 1).padStart(2, '0')}`, name, persons, area: Math.round(area(pts) * 100) / 100 }); };
  const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const f = (fk: string, x: number, y: number, w: number, d: number, h: number, rot = 0) => { els.push({ id: id('f'), layer: 'vybaveni', type: 'furniture', fk, x, y, w, d, h, rot }); };
  const man = (x: number, y: number, rot = 0, fk = 'osoba') => f(fk, x, y, fk === 'dite' ? 0.4 : 0.5, fk === 'dite' ? 0.3 : 0.4, fk === 'dite' ? 1.2 : 1.75, rot);
  const sym = (s: string, x: number, y: number, name?: string) => { els.push({ id: id('z'), layer: 'zarizeni', type: 'symbol', sym: s, x, y, rot: 0, ...(name ? { name } : {}) }); };
  const route = (...pts: P[]) => { els.push({ id: id('u'), layer: 'unik', type: 'route', pts }); };
  const dim = (a: P, b: P, off: number) => { els.push({ id: id('k'), layer: 'koty', type: 'dim', a, b, off }); };
  const stairs = (up: boolean) => { els.push({ id: id('s'), layer: 'konstrukce', type: 'stairs', ...ST, rot: 0, up, name: 'Schodiště' }); };
  wall([0, 0], [W, 0], 0.3, 'stena'); wall([W, 0], [W, D], 0.3, 'stena'); wall([W, D], [0, D], 0.3, 'stena'); wall([0, D], [0, 0], 0.3, 'stena');
  wall([L, 0], [L, D], 0.2, 'stena'); wall([R, 0], [R, D], 0.2, 'stena'); wall([L, 7], [R, 7], 0.12, 'pricka');
  dim([0, D], [W, D], 0.9); dim([0, 0], [0, D], 0.7);
  return { els, rooms, wall, door, win, room, rect, f, man, sym, route, dim, stairs };
}
/** Hala vyššího podlaží: podlaha má otvor pro schodiště. */
const hall = (y0: number): P[] => [[L, y0], [R, y0], [R, S0], [ST.x - ST.w / 2 - 0.05, S0], [ST.x - ST.w / 2 - 0.05, S1], [R, S1], [R, 7], [L, 7]];

export function sampleHouse(): SampleFloor[] {
  const out: SampleFloor[] = []; const add = (level: number, name: string, k: ReturnType<typeof kit>) => out.push({ level, name, height: 3, area: W * D, els: k.els, rooms: k.rooms });
  // ---- 1. NP: garáž, zádveří, hala, obývací pokoj s kuchyní, prádelna, kotelna, sklad pod schody ----
  { const k = kit(1); const { wall, door, win, room, rect, f, sym, route, stairs, man } = k;
    wall([0, 3.4], [L, 3.4], 0.2, 'stena'); wall([L, 1.8], [R, 1.8], 0.12, 'pricka');
    room('Obývací pokoj s kuchyní', rect(R, 0, W, D), 3); room('Garáž', rect(0, 3.4, L, D)); room('Zádveří', rect(L, 7, R, D)); room('Hala', hall(1.8)); room('Sklad', rect(ST.x - ST.w / 2 - 0.05, S0, R, S1)); room('Prádelna a WC', rect(0, 0, L, 3.4)); room('Kotelna', rect(L, 0, R, 1.8));
    door(5.6, D, 0, 1, 'vychod', 'Hlavní vchod'); door(W, 6, 90, 1.6, 'vychod', 'Terasa'); door(4.95, 7, 0, 0.9); door(R, 6.4, 90, 0.9); door(L, 7.9, 90, 0.9, 'pozarni', 'Dveře do garáže'); door(L, 2.6, 90); door(5.2, 1.8, 0);
    win(2.2, D, 0, 2.6, 2.2, 0, 'Garážová vrata'); win(8.9, D, 0, 2.2, 1.6, 0.7); win(W, 2.4, 90, 1.6); win(8.9, 0, 0, 1.4, 1, 1.2); win(1.6, 0, 0, 0.9, 0.7, 1.5); win(5.6, 0, 0, 0.6, 0.6, 1.6);
    stairs(true); f('auto', 2.1, 6.3, 1.9, 4.4, 1.5, 180); f('regal', 0.5, 4.4, 1.4, 0.45, 2, 90);
    f('kuchyn', 8.3, 0.5, 2.6, 0.6, 2.1); f('lednice', 10.4, 0.5, 0.65, 0.65, 1.85); f('jednaci', 8.9, 3.1, 2, 2, 0.9); f('pohovka', 8.7, 7.9, 2.2, 0.9, 0.8, 180); f('stul', 8.7, 6.7, 1, 0.5, 0.4); f('rostlina', 10.45, 8.4, 0.5, 0.5, 1.3); f('skrin', 6.45, 8.1, 1.2, 0.4, 2, 90);
    f('wc', 0.6, 0.6, 0.4, 0.65, 0.8); f('umyvadlo', 1.6, 0.45, 0.6, 0.45, 0.85); f('pracka', 3.3, 0.5, 0.6, 0.6, 0.85); f('kotel', 4.6, 0.4, 0.5, 0.45, 1.6);
    man(7.5, 2.2, 90); man(9.7, 7, 200); man(8.2, 5.4, 160, 'dite');
    sym('detektor', 5, 3.3); sym('detektor', 8.9, 1.6); sym('detektor', 2.2, 4); sym('hasicak', 4.42, 7.35);
    route([6.2, 6.3], [4.72, 6.3], [4.72, 8.35], [5.3, 8.85]); route([8.4, 6.05], [10.9, 6.05]); add(1, '1. NP', k); }
  // ---- 2. NP: ložnice, dva dětské pokoje, koupelna, šatna ----
  { const k = kit(2); const { wall, door, win, room, rect, f, sym, route, stairs } = k;
    wall([0, 4.5], [L, 4.5], 0.12, 'pricka'); wall([R, 3.6], [W, 3.6], 0.12, 'pricka');
    room('Ložnice', rect(0, 0, L, 4.5), 2); room('Dětský pokoj 1', rect(0, 4.5, L, D), 1); room('Dětský pokoj 2', rect(R, 3.6, W, D), 1); room('Koupelna', rect(R, 0, W, 3.6)); room('Šatna', rect(L, 7, R, D)); room('Hala', hall(0));
    door(L, 3.7, 90); door(L, 6.3, 90); door(R, 6.4, 90); door(R, 1.2, 90, 0.7); door(5.1, 7, 0, 0.7);
    win(2.2, 0, 0, 1.8); win(0, 2.2, 90, 1.2); win(2.2, D, 0, 1.8); win(8.9, D, 0, 1.8); win(W, 6.3, 90, 1.5); win(W, 1.8, 90, 0.9, 0.8, 1.4); win(5.6, D, 0, 0.8, 0.8, 1.4); win(5.6, 0, 0, 1.2);
    stairs(true); f('postel', 1.6, 1.35, 1.8, 2.1, 0.5); f('skrin', 2, 4.15, 2.4, 0.55, 2.1, 180); f('postel', 0.75, 7.75, 0.95, 2, 0.5, 180); f('pracoviste', 3.2, 8.05, 1.2, 1.3, 1.2, 180); f('skrin', 0.5, 5.3, 1.1, 0.5, 2, 90);
    f('postel', 10.3, 4.85, 0.95, 2, 0.5); f('pracoviste', 8.9, 8.05, 1.2, 1.3, 1.2, 180); f('skrin', 8, 4, 1.4, 0.5, 2); f('vana', 10, 0.6, 1.65, 0.8, 0.57); f('umyvadlo', 8.3, 0.45, 0.7, 0.45, 0.85); f('wc', 7.4, 3.1, 0.4, 0.65, 0.8, 180);
    f('regal', 4.55, 8.2, 1.2, 0.45, 2, 90); f('regal', 6.4, 8, 1.6, 0.45, 2, 270);
    sym('detektor', 5, 3.3); sym('detektor', 2.2, 2.9);
    route([3.4, 3.7], [5, 3.7], [5, 6.4], [6.2, 6.4], [6.2, 5.9]); route([8.4, 6.4], [6.4, 6.4]); route([3.4, 6.3], [4.9, 6.3]); add(2, '2. NP', k); }
  // ---- 3. NP: pracovna, pokoj pro hosty, herna, koupelna, komora ----
  { const k = kit(3); const { wall, door, win, room, rect, f, sym, route, stairs } = k;
    wall([0, 4.5], [L, 4.5], 0.12, 'pricka'); wall([R, 3], [W, 3], 0.12, 'pricka');
    room('Pracovna', rect(0, 0, L, 4.5)); room('Pokoj pro hosty', rect(0, 4.5, L, D), 2); room('Herna', rect(R, 3, W, D), 1); room('Koupelna', rect(R, 0, W, 3)); room('Komora', rect(L, 7, R, D)); room('Hala', hall(0));
    door(L, 3.7, 90); door(L, 6.3, 90); door(R, 6.4, 90); door(R, 1.2, 90, 0.7); door(5.1, 7, 0, 0.7);
    win(2.2, 0, 0, 1.8); win(2.2, D, 0, 1.8); win(8.9, D, 0, 2.2); win(W, 6, 90, 1.5); win(W, 1.5, 90, 0.9, 0.8, 1.4); win(5.6, 0, 0, 1.2);
    stairs(false); f('pracoviste', 2.2, 1.2, 1.6, 1.5, 1.2); f('skrin', 0.5, 3, 2, 0.45, 2, 90); f('pohovka', 2, 4, 1.8, 0.85, 0.8, 180);
    f('postel', 1.6, 7.75, 1.6, 2, 0.5, 180); f('skrin', 0.5, 5.4, 1.1, 0.5, 2, 90); f('pohovka', 10.35, 6, 2.2, 0.9, 0.8, 90); f('stul', 8.7, 4.4, 1.8, 1, 0.75); f('rostlina', 7.3, 8.5, 0.5, 0.5, 1.3); f('regal', 8.6, 3.4, 1.8, 0.4, 1.8);
    f('sprcha', 10.35, 0.65, 0.9, 0.9, 2); f('umyvadlo', 8.3, 0.45, 0.7, 0.45, 0.85); f('wc', 7.4, 2.5, 0.4, 0.65, 0.8, 180); f('regal', 6.4, 8, 1.6, 0.45, 2, 270);
    sym('detektor', 5, 3.3); sym('hasicak', 4.42, 5.3);
    route([3.4, 6.3], [5, 6.3], [5, 1.5], [6.2, 1.5], [6.2, 2.1]); route([8.4, 6.4], [5.1, 6.4]); add(3, '3. NP', k); }
  return out;
}
