import Link from 'next/link';
import { q } from '@/lib/org';
import { isSupabase } from '@/lib/config';
import { docCats, docOptions } from '@/lib/queries';
import { PageHead, Empty, Badge } from '@/components/page';
import { UploadForm } from '@/components/doc-forms';
import { DOC_STATUS, fmtDateTime, validity } from '@/lib/format';

export const metadata = { title: 'Dokumenty' };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const term = (sp.q || '').trim().slice(0, 100), cat = sp.kategorie || '', status = sp.stav || '', folder = sp.slozka || '', building = sp.budova || '', valid = sp.platnost || '';
  const trash = sp.kos === '1';
  const d = await q(async (tx, ctx) => {
    const args = [ctx.org.id, trash, term, cat, status, folder, building, valid];
    const rows = (await tx.query(`select d.id, d.title, d.category, d.folder, d.status, d.valid_until, d.tags, d.current_version, d.updated_at, d.deleted_at,
        b.name building, c.name client, v.file_name, v.mime_type
      from documents d left join buildings b on b.id=d.building_id left join clients c on c.id=d.client_id
      left join document_versions v on v.document_id=d.id and v.version=d.current_version
      where d.organization_id=$1 and (d.deleted_at is not null)=$2
        and ($3='' or d.search @@ plainto_tsquery('simple',$3) or d.title ilike '%'||$3||'%' or v.file_name ilike '%'||$3||'%')
        and ($4='' or d.category=$4) and ($5='' or d.status=$5) and ($6='' or d.folder=$6 or d.folder like $6||'/%')
        and ($7='' or d.building_id::text=$7)
        and ($8='' or ($8='prosla' and d.valid_until < current_date) or ($8='brzy' and d.valid_until between current_date and current_date+30))
      order by d.updated_at desc limit 300`, args)).rows;
    const folders = (await tx.query(`select folder, count(*)::int n from documents where organization_id=$1 and deleted_at is null and folder<>'' group by folder order by folder`, [ctx.org.id])).rows;
    const cats = (await tx.query(`select category, count(*)::int n from documents where organization_id=$1 and deleted_at is null group by category`, [ctx.org.id])).rows;
    const opts = sp.nahrat ? await docOptions(tx, ctx.org.id) : { buildings: [], clients: [], cats: await docCats(tx, ctx.org.id) };
    const asset = sp.nahrat && /^[0-9a-f-]{36}$/.test(sp.zarizeni || '') ? (await tx.query("select id, code||' · '||name as name, building_id from assets where id=$1", [sp.zarizeni])).rows[0] : undefined;
    const bname = building ? (await tx.query('select name from buildings where id::text=$1', [building])).rows[0]?.name : null;
    return { rows, folders, cats, opts, bname, ctx, asset };
  });
  const base = { ...(term && { q: term }), ...(cat && { kategorie: cat }), ...(status && { stav: status }), ...(folder && { slozka: folder }), ...(building && { budova: building }), ...(valid && { platnost: valid }), ...(trash && { kos: '1' }) };
  const link = (o: Record<string, string | null>) => { const x: Record<string, string> = { ...base }; for (const [k, v] of Object.entries(o)) { if (v === null) delete x[k]; else x[k] = v; } return '/dokumenty?' + new URLSearchParams(x).toString(); };
  // Strom složek: rozpad cest na úrovně
  const tree = new Map<string, number>();
  for (const f of d.folders) { const parts = f.folder.split('/'); for (let i = 1; i <= parts.length; i++) { const p = parts.slice(0, i).join('/'); tree.set(p, (tree.get(p) || 0) + f.n); } }
  const canW = d.ctx.can('documents.write');
  return (
    <>
      <PageHead title={trash ? 'Koš' : 'Dokumenty'} sub={trash ? 'Dokumenty v koši lze obnovit nebo trvale smazat.' : 'Požární dokumentace, revize, certifikáty a další podklady.'}
        crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/dokumenty', label: 'Dokumenty' }, ...(trash ? [{ label: 'Koš' }] : [])]}>
        <Link className="btn" href={trash ? '/dokumenty' : '/dokumenty?kos=1'}>{trash ? 'Zpět na dokumenty' : 'Koš'}</Link>
        {canW && !trash && !sp.nahrat && <Link className="btn primary" href={link({ nahrat: '1' })}>Nahrát dokument</Link>}
      </PageHead>
      {sp.nahrat && canW && (
        <section className="card" style={{ marginBottom: 16 }}><h2 style={{ marginBottom: 14 }}>Nahrát dokument</h2>
          <UploadForm buildings={d.opts.buildings} clients={d.opts.clients} cats={d.opts.cats} asset={d.asset} building={building || undefined} direct={isSupabase()} /></section>
      )}
      <div className="grid docs-layout">
        <aside className="card desktop-only" aria-label="Složky a kategorie" style={{ alignSelf: 'start' }}>
          <h3 style={{ marginBottom: 8 }}>Složky</h3>
          <nav className="stack" style={{ gap: 2 }}>
            <Link className={'nav-item' + (!folder ? ' on' : '')} href={link({ slozka: null })}><span>Všechny</span></Link>
            {[...tree.entries()].map(([p, n]) => <Link key={p} className={'nav-item' + (folder === p ? ' on' : '')} href={link({ slozka: p })} style={{ paddingLeft: 10 + 14 * (p.split('/').length - 1) }}><span>{p.split('/').pop()}</span><span className="dim small" style={{ marginLeft: 'auto' }}>{n}</span></Link>)}
            {tree.size === 0 && <span className="small dim">Zatím žádné složky.</span>}
          </nav>
          <h3 style={{ margin: '16px 0 8px' }}>Kategorie</h3>
          <nav className="stack" style={{ gap: 2 }}>
            {d.cats.sort((a, b) => b.n - a.n).map((c) => <Link key={c.category} className={'nav-item' + (cat === c.category ? ' on' : '')} href={link({ kategorie: cat === c.category ? null : c.category })}><span>{d.opts.cats[c.category] || 'Zrušená kategorie'}</span><span className="dim small" style={{ marginLeft: 'auto' }}>{c.n}</span></Link>)}
          </nav>
        </aside>
        <section className="card" style={{ minWidth: 0 }}>
          <form className="filters" role="search">
            {Object.entries(base).filter(([k]) => ['slozka', 'budova', 'kos'].includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <input className="input" name="q" defaultValue={term} placeholder="Fulltext: název, popis, štítky, soubor" aria-label="Hledat dokumenty" style={{ minWidth: 240 }} />
            <select className="input" name="kategorie" defaultValue={cat} aria-label="Kategorie"><option value="">Všechny kategorie</option>{Object.entries(d.opts.cats).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className="input" name="stav" defaultValue={status} aria-label="Stav"><option value="">Všechny stavy</option>{Object.entries(DOC_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
            <select className="input" name="platnost" defaultValue={valid} aria-label="Platnost"><option value="">Jakákoli platnost</option><option value="brzy">Končí do 30 dnů</option><option value="prosla">Prošlá</option></select>
            <button className="btn sm" type="submit">Filtrovat</button>
          </form>
          {(folder || building) && <div className="row small" style={{ marginBottom: 12 }}>{folder && <Badge tone="info">Složka: {folder}</Badge>}{building && <Badge tone="info">Budova: {d.bname || '—'}</Badge>}<Link href="/dokumenty" className="small">Zrušit</Link></div>}
          {d.rows.length === 0 ? (
            <Empty title={trash ? 'Koš je prázdný' : Object.keys(base).length ? 'Žádný dokument neodpovídá filtru' : 'Zatím žádné dokumenty'}
              action={!trash && canW && !Object.keys(base).length ? <Link className="btn primary" href="/dokumenty?nahrat=1">Nahrát první dokument</Link> : undefined} />
          ) : (
            <form action="/api/dokumenty/zip" method="get">
              <div className="table-wrap"><table className="table">
                <thead><tr>{d.ctx.can('documents.export') && !trash && <th><span className="sr-only">Vybrat</span></th>}<th>Dokument</th><th>Kategorie</th><th>Vazba</th><th>Stav</th><th>Platnost</th><th>Změněno</th></tr></thead>
                <tbody>{d.rows.map((r) => { const v = validity(r.valid_until); return (
                  <tr key={r.id}>
                    {d.ctx.can('documents.export') && !trash && <td><input type="checkbox" name="id" value={r.id} aria-label={`Vybrat ${r.title}`} /></td>}
                    <td><Link className="rowlink" href={`/dokumenty/${r.id}`}>{r.title}</Link><div className="small muted">{r.file_name || 'bez souboru'}{r.current_version > 1 && ` · v${r.current_version}`}{r.folder && ` · ${r.folder}`}</div>
                      {r.tags?.length > 0 && <div className="row" style={{ gap: 4, marginTop: 4 }}>{r.tags.slice(0, 4).map((t: string) => <span key={t} className="badge">{t}</span>)}</div>}</td>
                    <td className="small">{d.opts.cats[r.category] || '—'}</td>
                    <td className="small">{r.building || r.client || <span className="dim">organizace</span>}</td>
                    <td><Badge tone={DOC_STATUS[r.status].tone}>{DOC_STATUS[r.status].label}</Badge></td>
                    <td>{v ? <Badge tone={v.tone}>{v.label}</Badge> : <span className="dim">—</span>}</td>
                    <td className="small muted">{fmtDateTime(r.updated_at)}</td>
                  </tr>); })}</tbody>
              </table></div>
              {d.ctx.can('documents.export') && !trash && <div className="pager"><button className="btn sm" type="submit">Stáhnout vybrané (ZIP)</button></div>}
            </form>
          )}
        </section>
      </div>
    </>
  );
}
