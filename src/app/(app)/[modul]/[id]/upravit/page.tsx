import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { bySlug } from '@/lib/modules';
import { customFields, getRow, loadOptions, refKinds, UUID } from '@/lib/entity';
import { PageHead } from '@/components/page';
import { EntityForm } from '@/components/entity/entity-form';

export const metadata = { title: 'Úprava' };
export default async function Page({ params }: { params: Promise<{ modul: string; id: string }> }) {
  const { modul, id } = await params; const def = bySlug(modul); if (!def || !UUID.test(id)) notFound();
  const d = await q(async (tx, ctx) => { if (!ctx.can(def.perm + (def.slug === 'metodiky' ? '.approve' : '.write')) || ctx.clientScope) return null; const row = await getRow(tx, def, id); if (!row || !row.organization_id) return null;
    return { row: JSON.parse(JSON.stringify(row)), options: await loadOptions(tx, ctx.org.id, refKinds(def, (f) => !f.noForm)), cf: await customFields(tx, ctx.org.id, def) }; });
  if (!d) notFound();
  return <><PageHead title={`Upravit: ${d.row[def.name]}`} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: `/${def.slug}`, label: def.title }, { href: `/${def.slug}/${id}`, label: d.row[def.name] }, { label: 'Úprava' }]} />
    <EntityForm slug={def.slug} row={d.row} options={d.options} custom={d.cf} cancel={`/${def.slug}/${id}`} /></>;
}
