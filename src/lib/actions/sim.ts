'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';

const schema = z.object({
  building: z.uuid(), scenario: z.uuid().nullable(), name: z.string().trim().min(1).max(200),
  model: z.record(z.string(), z.unknown()), summary: z.object({
    persons: z.number().int().min(0).max(1e6).nullable().optional(), exits: z.number().int().min(0).max(1e4).optional(),
    aset_s: z.number().min(0).max(1e6).nullable().optional(), rset_s: z.number().min(0).max(1e6).nullable().optional(),
    trapped: z.number().int().min(0).nullable().optional(), floors: z.number().int().min(1).max(500).optional(),
  }), result: z.record(z.string(), z.unknown()).nullable().optional(),
});

/** Uloží scénář z vloženého simulátoru. Velikost a struktura se ověřují; zápis podléhá RLS (simulations.run). */
export async function saveScenarioAction(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const raw = JSON.stringify(input ?? null);
  if (raw.length > 5_500_000) return { ok: false, error: 'Scénář je příliš velký (max. 5,5 MB).' };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: 'Neplatná data scénáře.' };
  const d = p.data;
  const model = { ...d.model }; delete (model as Record<string, unknown>).under;
  try {
    const id = await q(async (tx, ctx) => {
      if (d.scenario) {
        const r = await tx.query('update evacuation_scenarios set name=$2, model=$3, summary=$4, result=$5 where id=$1 returning id', [d.scenario, d.name, model, d.summary, d.result ?? null]);
        if (r.rowCount) return r.rows[0].id as string;
      }
      return (await tx.query('insert into evacuation_scenarios(organization_id,building_id,name,model,summary,result) values ($1,$2,$3,$4,$5,$6) returning id', [ctx.org.id, d.building, d.name, model, d.summary, d.result ?? null])).rows[0].id as string;
    });
    revalidatePath('/studio/evakuace'); revalidatePath(`/objekty/${d.building}`);
    return { ok: true, id };
  } catch (e) { return { ok: false, error: dbErrorMessage(e) }; }
}

export async function deleteScenarioAction(fd: FormData) {
  try { const n = await q(async (tx) => (await tx.query('delete from evacuation_scenarios where id=$1', [String(fd.get('id'))])).rowCount); await flash(n ? 'Scénář byl smazán.' : 'K této akci nemáte oprávnění.'); }
  catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath('/studio/evakuace');
}

/** Vložení výsledku z jiného evakuačního programu (např. Pathfinder) z CSV: čas a počet osob, které zbývají uvnitř. */
export async function importEvacAction(d: { building: string; name: string; source: string; t: number[]; left: number[] }): Promise<{ error?: string; id?: string }> { const ok = z.object({ building: z.uuid(), name: z.string().trim().min(1).max(200), source: z.string().trim().min(1).max(200), t: z.array(z.number().min(0).max(1e6)).min(2).max(20000), left: z.array(z.number().min(0).max(1e6)).min(2).max(20000) }).safeParse(d); if (!ok.success || d.t.length !== d.left.length || d.t.some((x, i) => i > 0 && x < d.t[i - 1])) return { error: 'Data v souboru nejsou použitelná. Čas musí růst a každý řádek musí mít počet osob.' }; const n = Math.max(...d.left); const zi = d.left.findIndex((x, i) => x === 0 && i > 0); const rset = zi > 0 ? d.t[zi] : null; try { const id = await q(async (tx, c) => (await tx.query('insert into evacuation_scenarios(organization_id,building_id,name,model,summary,result) values ($1,$2,$3,$4,$5,$6) returning id', [c.org.id, d.building, d.name.trim(), { imported: true, source: d.source.trim() }, { persons: n, rset_s: rset, imported: true, source: d.source.trim() }, { v: 1, imported: true, source: d.source.trim(), n, t: d.t, out: d.left.map((x) => n - x), rooms: [], rset, trapped: rset == null ? d.left.at(-1) : 0 }])).rows[0].id as string); revalidatePath('/studio', 'layout'); return { id }; } catch (e) { return { error: dbErrorMessage(e) }; } }
