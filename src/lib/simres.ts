/** Vyhodnocení výsledků FDS (sdílí prohlížeč, porovnání i reporty). */
import type { DevDef, FdsOut, FireParams } from './fds';
export type Res = { t: number[]; cols: Record<string, { u?: string; v: (number | null)[] }> };
export type Limits = FireParams['limits'];
export type JobParams = { info: FdsOut['info']; duration: number; fire: FireParams };
export const QL: Record<DevDef['q'], { l: string; unit: string; dir: 1 | -1 }> = { T: { l: 'Teplota', unit: '°C', dir: 1 }, VIS: { l: 'Viditelnost', unit: 'm', dir: -1 }, CO: { l: 'Oxid uhelnatý', unit: 'ppm', dir: 1 }, FED: { l: 'FED (toxická dávka)', unit: '–', dir: 1 }, LAYER: { l: 'Výška čisté vrstvy', unit: 'm', dir: -1 }, SMOKE: { l: 'Hlásič kouře', unit: '%/m', dir: 1 }, SPR: { l: 'Teplota pojistky sprinkleru', unit: '°C', dir: 1 }, FLOW: { l: 'Rychlost proudění', unit: 'm/s', dir: 1 } };
/** První čas, kdy veličina dosáhne meze (s lineární interpolací). */
export function crossing(r: Res, id: string, q: DevDef['q'], lim: number | null | undefined): number | null { const c = r.cols[id]; if (!c || lim == null) return null; const d = QL[q].dir; for (let i = 0; i < c.v.length; i++) { const v = c.v[i]; if (v == null) continue; if ((v - lim) * d >= 0) { const p = i ? c.v[i - 1] : null; if (p == null || p === v) return r.t[i]; const k = (lim - p) / (v - p); return r.t[i - 1] + (r.t[i] - r.t[i - 1]) * Math.max(0, Math.min(1, k)); } } return null; }
export const extreme = (r: Res, id: string, q: DevDef['q']) => { const v = r.cols[id]?.v.filter((x): x is number => x != null); return v?.length ? (QL[q].dir > 0 ? Math.max(...v) : Math.min(...v)) : null; };
export type RoomRow = { key: string; name: string; floor?: string; x?: number; y?: number; T: number | null; VIS: number | null; CO: number | null; FED: number | null; LAYER: number | null; hit: { q: 'T' | 'VIS' | 'CO' | 'FED'; t: number }[]; aset: number | null };
/** Souhrn po místech měření: krajní hodnoty a první překročení zadaných mezí. */
export function roomRows(devs: DevDef[], r: Res, lim: Limits): RoomRow[] { const g = new Map<string, DevDef[]>(); devs.forEach((d) => { if (['SMOKE', 'SPR', 'FLOW'].includes(d.q)) return; const k = d.id.slice(1); g.set(k, [...(g.get(k) || []), d]); }); return [...g].map(([k, ds]) => { const e = (q: DevDef['q']) => { const d = ds.find((x) => x.q === q); return d ? extreme(r, d.id, q) : null; }; const hit = (['T', 'VIS', 'CO', 'FED'] as const).flatMap((q) => { const d = ds.find((x) => x.q === q); const t = d ? crossing(r, d.id, q, lim[q]) : null; return t == null ? [] : [{ q, t }]; }).sort((a, b) => a.t - b.t); return { key: k, name: ds[0].name, floor: ds[0].floor, x: ds[0].x, y: ds[0].y, T: e('T'), VIS: e('VIS'), CO: e('CO'), FED: e('FED'), LAYER: e('LAYER'), hit, aset: hit[0]?.t ?? null }; }); }
/** Reakce hlásičů a sprinklerů. Mez hlásiče 3,24 %/m je výchozí hodnota FDS. */
export const SMOKE_DEFAULT = 3.24;
export const activations = (devs: DevDef[], r: Res, spr: number | null) => devs.filter((d) => d.q === 'SMOKE' || d.q === 'SPR').map((d) => ({ name: d.name, q: d.q, t: crossing(r, d.id, d.q, d.q === 'SMOKE' ? SMOKE_DEFAULT : spr) }));
/** Zředí řadu pro graf. */
export const thin = (r: Res, id: string, n = 120) => { const v = r.cols[id]?.v || []; const s = Math.max(1, Math.ceil(v.length / n)); return v.filter((_, i) => i % s === 0); };
export const thinT = (r: Res, n = 120) => { const s = Math.max(1, Math.ceil(r.t.length / n)); return r.t.filter((_, i) => i % s === 0); };
