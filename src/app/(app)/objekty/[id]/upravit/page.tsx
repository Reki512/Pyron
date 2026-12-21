import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { siteOptions } from '@/lib/queries';
import { PageHead, Empty } from '@/components/page';
import { BuildingForm } from '@/components/building-form';

export const metadata = { title: 'Upravit budovu' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await q(async (tx, ctx) => ({ b: (await tx.query('select * from buildings where id=$1', [id])).rows[0], sites: await siteOptions(tx, ctx.org.id), ctx }));
  if (!d.b) notFound();
  return (
    <>
      <PageHead title={`Upravit: ${d.b.name}`} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/objekty', label: 'Objekty' }, { href: `/objekty/${id}`, label: d.b.name }, { label: 'Upravit' }]} />
      <section className="card">{d.ctx.can('objects.write') ? <BuildingForm b={d.b} sites={d.sites} cancelHref={`/objekty/${id}`} /> : <Empty title="K úpravě objektu nemáte oprávnění" />}</section>
    </>
  );
}
