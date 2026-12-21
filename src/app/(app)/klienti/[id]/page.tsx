import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { PageHead, Empty, Badge } from '@/components/page';
import { ClientForm } from '@/components/client-form';
import { SiteForm, ContactForm } from '@/components/inline-forms';
import { ConfirmButton } from '@/components/confirm';
import { archiveClientAction, deleteContactAction } from '@/lib/actions/objects';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ upravit?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await q(async (tx, ctx) => {
    const c = (await tx.query('select * from clients where id=$1', [id])).rows[0];
    if (!c) return null;
    const sites = (await tx.query(`select s.*, (select count(*) from buildings b where b.site_id=s.id and b.archived_at is null)::int nb from sites s where s.client_id=$1 order by s.name`, [id])).rows;
    const buildings = (await tx.query(`select b.id, b.name, b.address, b.building_type, b.archived_at, s.name site from buildings b join sites s on s.id=b.site_id where b.client_id=$1 order by b.archived_at nulls first, b.name`, [id])).rows;
    const contacts = (await tx.query('select * from contacts where client_id=$1 order by full_name', [id])).rows;
    return { c, sites, buildings, contacts, ctx };
  });
  if (!d) notFound();
  const { c, sites, buildings, contacts, ctx } = d;
  const w = ctx.can('clients.write'), wo = ctx.can('objects.write');
  return (
    <>
      <PageHead title={c.name} sub={[c.ico && `IČO ${c.ico}`, c.address].filter(Boolean).join(' · ') || 'Klient'} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/klienti', label: 'Klienti' }, { label: c.name }]}>
        {c.archived_at && <Badge>Archivovaný</Badge>}
        {w && !sp.upravit && <Link className="btn" href={`/klienti/${id}?upravit=1`}>Upravit</Link>}
        {w && <ConfirmButton action={archiveClientAction} fields={{ id, on: c.archived_at ? '0' : '1' }} className="btn" danger={!c.archived_at}
          label={c.archived_at ? 'Obnovit' : 'Archivovat'} title={c.archived_at ? 'Obnovit klienta?' : 'Archivovat klienta?'}
          text={c.archived_at ? 'Klient se znovu zobrazí v seznamech.' : 'Klient zmizí z běžných seznamů. Jeho areály, budovy a dokumenty zůstanou zachovány.'} confirmLabel={c.archived_at ? 'Obnovit' : 'Archivovat'} />}
      </PageHead>
      {sp.upravit && w && <section className="card" style={{ marginBottom: 16 }}><h2 style={{ marginBottom: 14 }}>Upravit klienta</h2><ClientForm c={c} cancelHref={`/klienti/${id}`} /></section>}
      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h2>Areály</h2><span className="meta">{sites.length}</span></div>
          {sites.length === 0 ? <p className="muted small">Klient zatím nemá žádný areál. Budovy se zakládají v areálu.</p> : (
            <ul className="timeline">{sites.map((s) => <li key={s.id}><span className="dot" /><span><b>{s.name}</b><br /><span className="small muted">{s.address || 'bez adresy'}</span></span><span className="small muted">{s.nb} budov</span></li>)}</ul>
          )}
          {wo && <details style={{ marginTop: 12 }}><summary className="btn sm">Nový areál</summary><div style={{ marginTop: 12 }}><SiteForm client={id} /></div></details>}
        </section>
        <section className="card">
          <div className="card-head"><h2>Kontaktní osoby</h2><span className="meta">{contacts.length}</span></div>
          {contacts.length === 0 ? <p className="muted small">Žádné kontakty.</p> : (
            <ul className="timeline">{contacts.map((k) => <li key={k.id}><span className="dot" /><span><b>{k.full_name}</b>{k.position && <span className="muted"> · {k.position}</span>}<br /><span className="small muted">{[k.email, k.phone].filter(Boolean).join(' · ') || '—'}</span></span>
              {w ? <ConfirmButton action={deleteContactAction} fields={{ id: k.id, client: id }} label="Smazat" title="Smazat kontakt?" text={`Kontakt ${k.full_name} bude odstraněn.`} confirmLabel="Smazat" className="btn ghost sm" /> : <span />}</li>)}</ul>
          )}
          {w && <details style={{ marginTop: 12 }}><summary className="btn sm">Nový kontakt</summary><div style={{ marginTop: 12 }}><ContactForm client={id} /></div></details>}
        </section>
        <section className="card span2">
          <div className="card-head"><h2>Budovy</h2><span className="meta">{buildings.length}</span>{wo && sites.length > 0 && <Link className="btn sm primary" href={`/objekty/novy?klient=${id}`}>Nová budova</Link>}</div>
          {buildings.length === 0 ? <Empty title="Žádné budovy">{sites.length ? 'Přidejte první budovu do některého z areálů.' : 'Nejdřív vytvořte areál.'}</Empty> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Budova</th><th>Areál</th><th>Typ</th><th>Adresa</th></tr></thead>
              <tbody>{buildings.map((b) => <tr key={b.id}><td><Link className="rowlink" href={`/objekty/${b.id}`}>{b.name}</Link>{b.archived_at && <> <Badge>Archiv</Badge></>}</td><td>{b.site}</td><td>{b.building_type || '—'}</td><td className="small">{b.address || '—'}</td></tr>)}</tbody></table></div>
          )}
        </section>
        {(c.email || c.phone || c.note) && <section className="card span2"><h2 style={{ marginBottom: 10 }}>Údaje</h2><dl className="kv"><dt>E-mail</dt><dd>{c.email || '—'}</dd><dt>Telefon</dt><dd>{c.phone || '—'}</dd><dt>DIČ</dt><dd>{c.dic || '—'}</dd><dt>Poznámka</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{c.note || '—'}</dd></dl></section>}
      </div>
    </>
  );
}
