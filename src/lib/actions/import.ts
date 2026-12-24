'use server';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { bySlug, type Field } from '../modules';
import { loadOptions, parseField, refKinds, customFields, parseCustom } from '../entity';
import { norm, parseCsv } from '../csv';
export type ImportResult = { error?: string; ok?: number; errors?: { row: number; msg: string }[]; dry?: boolean; preview?: string[][]; heads?: string[]; unknown?: string[] };
const CZD = (s: string) => { const m = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(s.trim()); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s; };
/** Import z CSV. Nejdřív zkušební běh s kontrolou všech řádků; zápis proběhne celý, nebo vůbec. */
export async function importAction(slug: string, text: string, commit: boolean): Promise<ImportResult> {
  const def = bySlug(slug); if (!def?.importable) return { error: 'Import není pro tento modul k dispozici.' }; if (text.length > 5_000_000) return { error: 'Soubor je příliš velký (max. 5 MB).' }; const rows = parseCsv(text); if (rows.length < 2) return { error: 'Soubor nemá žádné řádky s daty.' }; if (rows.length > 5001) return { error: 'Najednou lze importovat nejvýše 5000 řádků.' };
  try { return await q(async (tx, ctx) => { if (!ctx.can(def.perm + '.write')) return { error: 'K importu nemáte oprávnění.' };
      const cf = await customFields(tx, ctx.org.id, def); const fs = def.fields.filter((f) => !f.noForm && !['items', 'tplitems', 'checks', 'body', 'scale', 'levels'].includes(f.t)); const st = def.status ? { k: def.status.k, l: 'Stav', t: 'select', o: def.status.o } as Field : null; const all = [...fs, ...(st && def.table === 'assets' ? [st] : [])];
      const map = rows[0].map((h) => { const n = norm(h); return all.find((f) => norm(f.l) === n || norm(f.k) === n || (def.code && f.k === 'code' && n === 'cislo')); }); const cmap = rows[0].map((h) => cf.find((c) => norm(c.label) === norm(h))); const unknown = rows[0].filter((h, i) => !map[i] && !cmap[i] && h.trim()); const missing = all.filter((f) => f.req && f.def === undefined && !map.includes(f)); if (missing.length) return { error: `Chybí povinné sloupce: ${missing.map((f) => f.l).join(', ')}`, unknown };
      const opt = await loadOptions(tx, ctx.org.id, refKinds(def)); const idx: Record<string, Map<string, { id: string; building_id?: string }[]>> = {}; for (const [k, l] of Object.entries(opt)) { const m = new Map<string, { id: string; building_id?: string }[]>(); for (const o of l!) { const n = norm(o.l); m.set(n, [...(m.get(n) || []), o]); } idx[k] = m; }
      const errors: { row: number; msg: string }[] = [], ins: Record<string, unknown>[] = [];
      rows.slice(1).forEach((r, ri) => { const v: Record<string, unknown> = {}, e: string[] = []; for (const f of all) { const i = map.indexOf(f); let raw = i >= 0 ? (r[i] || '').trim() : ''; if (raw.startsWith("'")) raw = raw.slice(1); if (!raw) { if (f.def !== undefined) raw = typeof f.def === 'function' ? f.def() : f.def; else if (f.req) { e.push(`${f.l}: chybí hodnota`); continue; } else continue; }
            if (f.t === 'ref') { let c = idx[f.ref!]?.get(norm(raw)) || []; if (['floor', 'room', 'asset'].includes(f.ref!)) c = c.filter((x) => x.building_id === v.building_id); if (c.length !== 1) { e.push(`${f.l}: „${raw}“ ${c.length ? 'není jednoznačné' : 'neexistuje'}`); continue; } v[f.k] = c[0].id; continue; }
            if (f.t === 'select') { const o = f.o!.find((x) => norm(x.l) === norm(raw) || x.v === raw); if (!o) { e.push(`${f.l}: neznámá hodnota „${raw}“`); continue; } v[f.k] = o.v; continue; } if (f.t === 'bool') { v[f.k] = ['ano', '1', 'true', 'x'].includes(norm(raw)); continue; } if (f.t === 'date') raw = CZD(raw); if (f.unit) raw = raw.replace(new RegExp('\\s*' + f.unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), ''); const p = parseField(f, raw); if (p.e) e.push(`${f.l}: ${p.e}`); else v[f.k] = p.v; }
        if (cf.length) { const c = parseCustom(cf, (k) => { const i = cmap.findIndex((x) => x && 'c_' + x.key === k); return i >= 0 ? r[i] || '' : ''; }); Object.values(c.e).forEach((x) => e.push(x)); v.custom = JSON.stringify(c.v); }
        if (e.length) errors.push({ row: ri + 2, msg: e.join('; ') }); else ins.push(v); });
      if (!commit || errors.length) return { dry: true, ok: ins.length, errors: errors.slice(0, 100), unknown, heads: rows[0], preview: rows.slice(1, 6) };
      for (const v of ins) { const ks = Object.keys(v); await tx.query(`insert into ${def.table}(organization_id${ks.map((k) => ',' + k).join('')}) values ($1${ks.map((_, i) => `,$${i + 2}`).join('')})`, [ctx.org.id, ...ks.map((k) => v[k])]); }
      return { ok: ins.length }; }, { reason: 'Import z CSV' }).then((r) => { if (commit && r.ok && !r.dry) revalidatePath('/' + slug, 'layout'); return r; });
  } catch (e) { return { error: dbErrorMessage(e) }; }
}
