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
  }),
});

/** Uloží scénář z vloženého simulátoru. Velikost a struktura se ověřují; zápis podléhá RLS (simulations.run). */
export async function saveScenarioAction(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const raw = JSON.stringify(input ?? null);
  if (raw.length > 4_000_000) return { ok: false, error: 'Scénář je příliš velký (max. 4 MB).' };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: 'Neplatná data scénáře.' };
  const d = p.data;
  const model = { ...d.model }; delete (model as Record<string, unknown>).under;
  try {
    const id = await q(async (tx, ctx) => {
      if (d.scenario) {
        const r = await tx.query('update evacuation_scenarios set name=$2, model=$3, summary=$4 where id=$1 returning id', [d.scenario, d.name, model, d.summary]);
        if (r.rowCount) return r.rows[0].id as string;
      }
      return (await tx.query('insert into evacuation_scenarios(organization_id,building_id,name,model,summary) values ($1,$2,$3,$4,$5) returning id', [ctx.org.id, d.building, d.name, model, d.summary])).rows[0].id as string;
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
