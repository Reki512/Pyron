import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getOrgCtx, q } from '@/lib/org';
import { PageHead, Empty, Badge } from '@/components/page';
import { ClientForm } from '@/components/client-form';
import { fmtDate } from '@/lib/format';

export const metadata = { title: 'Klienti' };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; archiv?: string; novy?: string }> }) {
  if ((await getOrgCtx()).clientScope) redirect('/portal');
  const sp = await searchParams;
  const term = (sp.q || '').trim().slice(0, 100);
  const archived = sp.archiv === '1';
  const { rows, ctx } = await q(async (tx, ctx) => ({
    ctx,
    rows: (await tx.query(`select c.id, c.name, c.ico, c.email, c.phone, c.archived_at, c.created_at,
        (select count(*) from sites s where s.client_id=c.id)::int sites,
        (select count(*) from buildings b where b.client_id=c.id and b.archived_at is null)::int buildings
      from clients c where c.organization_id=$1 and ($2 = '' or c.name ilike '%'||$2||'%' or c.ico ilike $2||'%')
        and (c.archived_at is not null) = $3 order by c.name limit 500`, [ctx.org.id, term, archived])).rows,
  }));
  const canWrite = ctx.can('clients.write');
  return (
    <>
      <PageHead title="Klienti" sub="Společnosti a osoby, pro které spravujete objekty." crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Klienti' }]}>
        {canWrite && !sp.novy && <Link className="btn primary" href="/klienti?novy=1">Nový klient</Link>}
      </PageHead>
      {sp.novy && canWrite && (
        <section className="card" style={{ marginBottom: 16 }} aria-labelledby="nk"><h2 id="nk" style={{ marginBottom: 14 }}>Nový klient</h2><ClientForm cancelHref="/klienti" /></section>
      )}
      <section className="card">
        <form className="filters" role="search">
          <input className="input" name="q" defaultValue={term} placeholder="Hledat název nebo IČO" aria-label="Hledat klienty" />
          <label className="check small"><input type="checkbox" name="archiv" value="1" defaultChecked={archived} /> Archivovaní</label>
          <button className="btn sm" type="submit">Filtrovat</button>
        </form>
        {rows.length === 0 ? (
          <Empty title={term || archived ? 'Žádní klienti neodpovídají filtru' : 'Zatím nemáte žádné klienty'} action={canWrite && !term && !archived ? <Link className="btn primary" href="/klienti?novy=1">Přidat prvního klienta</Link> : undefined}>
            {!term && !archived ? 'Klient je první úroveň hierarchie: klient → areál → budova → podlaží → místnost.' : undefined}
          </Empty>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Název</th><th>IČO</th><th>Kontakt</th><th className="num">Areály</th><th className="num">Budovy</th><th>Vytvořeno</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td><Link className="rowlink" href={`/klienti/${r.id}`}>{r.name}</Link>{r.archived_at && <> <Badge>Archiv</Badge></>}</td>
                <td>{r.ico || '—'}</td><td className="small">{[r.email, r.phone].filter(Boolean).join(' · ') || '—'}</td>
                <td className="num">{r.sites}</td><td className="num">{r.buildings}</td><td className="small muted">{fmtDate(r.created_at)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
