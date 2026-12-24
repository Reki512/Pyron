import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { bySlug } from '@/lib/modules';
import { customFields, loadOptions, one, refKinds, UUID, type SP } from '@/lib/entity';
import { PageHead } from '@/components/page';
import { EntityForm } from '@/components/entity/entity-form';

export const metadata = { title: 'Nový záznam' };
export default async function Page({ params, searchParams }: { params: Promise<{ modul: string }>; searchParams: Promise<SP> }) {
  const def = bySlug((await params).modul); if (!def) notFound(); const sp = await searchParams;
  const d = await q(async (tx, ctx) => { if (!ctx.can(def.perm + (def.slug === 'metodiky' ? '.approve' : '.write')) || ctx.clientScope) return null; const initial: Record<string, string> = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, one(v)]));
    // Předvyplnění z knihovny rizik a z existujících záznamů
    if (def.slug === 'rizika' && UUID.test(initial.knihovna || '')) { const l = (await tx.query('select * from risk_library where id=$1', [initial.knihovna])).rows[0]; if (l) Object.assign(initial, { title: l.title, category: l.category || '', hazard: l.hazard || '', threatened: l.threatened || '', note: l.measures ? 'Doporučená opatření: ' + l.measures : '' }); }
    if (UUID.test(initial.kopie || '')) { const c = (await tx.query(`select * from ${def.table} where id=$1`, [initial.kopie])).rows[0]; if (c) for (const f of def.fields) if (!f.noForm && c[f.k] != null && !['date', 'datetime'].includes(f.t) && f.k !== 'code') initial[f.k] = f.t === 'scale' || f.t === 'lines' ? c[f.k].join('\n') : f.t === 'levels' ? c[f.k].map((l: { max: number; label: string; tone: string }) => `${l.max}; ${l.label}; ${l.tone}`).join('\n') : f.t === 'bool' ? (c[f.k] ? '1' : '') : typeof c[f.k] === 'object' ? JSON.stringify(c[f.k]) : String(c[f.k]); }
    if (def.fields.some((f) => f.k === 'building_id') && !initial.building_id && UUID.test(initial.budova || '')) initial.building_id = initial.budova;
    return { options: await loadOptions(tx, ctx.org.id, refKinds(def, (f) => !f.noForm)), cf: await customFields(tx, ctx.org.id, def), initial }; });
  if (!d) notFound();
  return <><PageHead title={`Nový záznam: ${def.one}`} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: `/${def.slug}`, label: def.title }, { label: 'Nový' }]} />
    <EntityForm slug={def.slug} options={d.options} custom={d.cf} initial={d.initial} back={d.initial._back} cancel={d.initial._back?.startsWith('/') && !d.initial._back.startsWith('//') ? d.initial._back : `/${def.slug}`} /></>;
}
