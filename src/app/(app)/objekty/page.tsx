import Link from 'next/link';
import { q } from '@/lib/org';
import { PageHead, Empty, Badge } from '@/components/page';
import { SampleButton } from '@/components/studio/sample-button';
import { BUILDING_TYPES, fmtNum } from '@/lib/format';

export const metadata = { title: 'Objekty' };
const PAGE = 50;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const term = (sp.q || '').trim().slice(0, 100), client = sp.klient || '', type = sp.typ || '', archived = sp.archiv === '1';
  const page = Math.max(1, Number(sp.strana) || 1);
  const d = await q(async (tx, ctx) => {
    const where = `b.organization_id=$1 and (b.archived_at is not null)=$2 and ($3='' or b.name ilike '%'||$3||'%' or b.address ilike '%'||$3||'%')
      and ($4='' or b.client_id::text=$4) and ($5='' or b.building_type=$5)`;
    const args = [ctx.org.id, archived, term, client, type];
    const total = (await tx.query(`select count(*)::int n from buildings b where ${where}`, args)).rows[0].n;
    const rows = (await tx.query(`select b.id, b.name, b.address, b.building_type, b.floors_above, b.floors_below, b.floor_area_m2, b.capacity_persons, b.archived_at,
        c.name client, s.name site, (select count(*) from floors f where f.building_id=b.id)::int nfloors,
        (select count(*) from documents d where d.building_id=b.id and d.deleted_at is null)::int ndocs
      from buildings b join sites s on s.id=b.site_id join clients c on c.id=b.client_id where ${where}
      order by c.name, b.name limit ${PAGE} offset ${(page - 1) * PAGE}`, args)).rows;
    const clients = (await tx.query('select id, name from clients where organization_id=$1 and archived_at is null order by name', [ctx.org.id])).rows;
    return { total, rows, clients, ctx };
  });
  const qs = (o: Record<string, string>) => '?' + new URLSearchParams({ ...(term && { q: term }), ...(client && { klient: client }), ...(type && { typ: type }), ...(archived && { archiv: '1' }), ...o }).toString();
  const pages = Math.max(1, Math.ceil(d.total / PAGE));
  return (
    <>
      <PageHead title="Objekty" sub={`${archived ? 'Archivovaných budov' : 'Budov'}: ${d.total}`} crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Objekty' }]}>
        {d.ctx.can('objects.export') && d.total > 0 && <><a className="btn" href={`/api/export/objekty${qs({ format: 'csv' })}`}>Export CSV</a><a className="btn" href={`/api/export/objekty${qs({ format: 'json' })}`}>Export JSON</a></>}
        {d.ctx.can('objects.write') && <Link className="btn primary" href="/objekty/novy">Nová budova</Link>}
      </PageHead>
      <section className="card">
        <form className="filters" role="search">
          <input className="input" name="q" defaultValue={term} placeholder="Název nebo adresa" aria-label="Hledat budovy" />
          <select className="input" name="klient" defaultValue={client} aria-label="Klient"><option value="">Všichni klienti</option>{d.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="input" name="typ" defaultValue={type} aria-label="Typ objektu"><option value="">Všechny typy</option>{BUILDING_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <label className="check small"><input type="checkbox" name="archiv" value="1" defaultChecked={archived} /> Archiv</label>
          <button className="btn sm" type="submit">Filtrovat</button>
          {(term || client || type || archived) && <Link className="btn ghost sm" href="/objekty">Zrušit filtr</Link>}
        </form>
        {d.rows.length === 0 ? (
          <Empty title={term || client || type || archived ? 'Žádná budova neodpovídá filtru' : 'Zatím nemáte žádné objekty'}
            action={!term && !client && !type && !archived && d.ctx.can('objects.write') ? <div className="row" style={{ justifyContent: 'center' }}><Link className="btn primary" href={d.clients.length ? '/objekty/novy' : '/klienti?novy=1'}>{d.clients.length ? 'Přidat budovu' : 'Začít klientem'}</Link>{d.ctx.can('plans.write') && d.ctx.can('clients.write') && <SampleButton />}</div> : undefined} />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Budova</th><th>Klient · areál</th><th>Typ</th><th className="num">Podlaží</th><th className="num">Plocha m²</th><th className="num">Kapacita</th><th className="num">Dokumenty</th></tr></thead>
            <tbody>{d.rows.map((r) => (
              <tr key={r.id}>
                <td><Link className="rowlink" href={`/objekty/${r.id}`}>{r.name}</Link>{r.archived_at && <> <Badge>Archiv</Badge></>}<div className="small muted">{r.address || '—'}</div></td>
                <td className="small">{r.client}<div className="muted">{r.site}</div></td>
                <td>{r.building_type || '—'}</td>
                <td className="num">{r.floors_above != null || r.floors_below != null ? `${r.floors_above ?? 0} + ${r.floors_below ?? 0}` : '—'}<div className="small dim">{r.nfloors} evid.</div></td>
                <td className="num">{fmtNum(r.floor_area_m2)}</td><td className="num">{fmtNum(r.capacity_persons)}</td><td className="num">{r.ndocs}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        {pages > 1 && <div className="pager">Strana {page} z {pages}
          {page > 1 && <Link className="btn sm" href={qs({ strana: String(page - 1) })}>Předchozí</Link>}
          {page < pages && <Link className="btn sm" href={qs({ strana: String(page + 1) })}>Další</Link>}</div>}
      </section>
    </>
  );
}
