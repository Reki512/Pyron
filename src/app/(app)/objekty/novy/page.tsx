import Link from 'next/link';
import { q } from '@/lib/org';
import { siteOptions } from '@/lib/queries';
import { PageHead, Empty } from '@/components/page';
import { BuildingForm } from '@/components/building-form';

export const metadata = { title: 'Nová budova' };

export default async function Page({ searchParams }: { searchParams: Promise<{ klient?: string; areal?: string }> }) {
  const sp = await searchParams;
  const { sites, ctx } = await q(async (tx, ctx) => ({ sites: await siteOptions(tx, ctx.org.id), ctx }));
  const def = sp.areal || sites.find((s) => s.client_id === sp.klient)?.id;
  return (
    <>
      <PageHead title="Nová budova" crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/objekty', label: 'Objekty' }, { label: 'Nová budova' }]} />
      <section className="card">
        {!ctx.can('objects.write') ? <Empty title="K vytváření objektů nemáte oprávnění" /> :
          sites.length === 0 ? <Empty title="Nejdřív vytvořte klienta a areál" action={<Link className="btn primary" href="/klienti?novy=1">Nový klient</Link>}>Budova vždy patří do areálu konkrétního klienta.</Empty> :
          <BuildingForm sites={sites} defaultSite={def} cancelHref="/objekty" />}
      </section>
    </>
  );
}
