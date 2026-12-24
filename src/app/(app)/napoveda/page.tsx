import { getOrgCtx } from '@/lib/org';
import { chaptersFor } from '@/lib/manual';
import { PageHead } from '@/components/page';
import { ManualIndex } from '@/components/manual';
export const metadata = { title: 'Nápověda' };
export default async function Page() {
  const client = !!(await getOrgCtx()).clientScope;
  return <><PageHead title="Nápověda" sub="Manuál k aplikaci, krok za krokem"><a className="btn" href={client ? '/manual/PYRON-manual-klient.pdf' : '/manual/PYRON-manual.pdf'} download>Stáhnout manuál v PDF</a></PageHead>
    <ManualIndex client={client} chapters={chaptersFor(client).map(({ id, title, lead, group }) => ({ id, title, lead, group }))} /></>;
}
