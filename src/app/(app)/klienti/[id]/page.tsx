import { redirect } from 'next/navigation';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrgCtx, q } from '@/lib/org';
import { PageHead, Empty, Badge } from '@/components/page';
import { Attachments, Comments, loadAttachments, loadComments } from '@/components/entity/shared';
import { bySlug } from '@/lib/modules';
import { fmtDate, fmtMoney } from '@/lib/format';
import { ClientForm } from '@/components/client-form';
import { SiteForm, ContactForm } from '@/components/inline-forms';
import { ConfirmButton } from '@/components/confirm';
import { archiveClientAction, deleteContactAction } from '@/lib/actions/objects';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ upravit?: string }> }) {
  if ((await getOrgCtx()).clientScope) redirect('/portal');
  const { id } = await params; const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await q(async (tx, ctx) => {
    const c = (await tx.query('select * from clients where id=$1', [id])).rows[0];
    if (!c) return null;
    const sites = (await tx.query(`select s.*, (select count(*) from buildings b where b.site_id=s.id and b.archived_at is null)::int nb from sites s where s.client_id=$1 order by s.name`, [id])).rows;
    const buildings = (await tx.query(`select b.id, b.name, b.address, b.building_type, b.archived_at, s.name site from buildings b join sites s on s.id=b.site_id where b.client_id=$1 order by b.archived_at nulls first, b.name`, [id])).rows;
    const contacts = (await tx.query('select * from contacts where client_id=$1 order by full_name', [id])).rows;
    const L = async (ok: boolean, t: string, name: string, x = '') => ok ? (await tx.query(`select id, code, ${name} as name, status, created_at${x} from ${t} where client_id=$1 order by created_at desc limit 20`, [id])).rows : null;
    const biz = { zakazky: await L(ctx.can('crm.read'), 'jobs', 'title'), nabidky: await L(ctx.can('quotes.read'), 'quotes', 'title', ', total'), smlouvy: await L(ctx.can('crm.read'), 'contracts', 'title'), faktury: await L(ctx.can('finance.read'), 'invoices', 'title', ', total') };
    const docs = ctx.can('documents.read') ? (await tx.query('select id, title, updated_at from documents where client_id=$1 and deleted_at is null order by updated_at desc limit 8', [id])).rows : [];
    return { c, sites, buildings, contacts, ctx, biz, docs, com: await loadComments(tx, 'clients', id), att: await loadAttachments(tx, 'clients', id) };
  });
  if (!d) notFound();
  const { c, sites, buildings, contacts, ctx, biz, docs, com, att } = d;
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
      <div className="grid g2" style={{ alignItems: "start" }}>
        <section className="card">
          <div className="card-head"><h2>Areály</h2><span className="meta">{sites.length}</span></div>
          {sites.length === 0 ? <p className="muted small">Klient zatím nemá žádný areál. Budovy se zakládají v areálu.</p> : (
            <ul className="timeline">{sites.map((s) => <li key={s.id}><span className="dot" /><span><b>{s.name}</b><br /><span className="small muted">{s.address || 'bez adresy'}</span></span><span className="small muted">budov: {s.nb}</span></li>)}</ul>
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
        {(['zakazky', 'nabidky', 'smlouvy', 'faktury'] as const).map((k) => { const l = biz[k]; const e = bySlug(k)!; if (!l || (!l.length && !ctx.can(e.perm + '.write'))) return null; return <section key={k} className="card"><div className="card-head"><h2>{e.title}</h2><span className="meta">{l.length || ''}</span>{ctx.can(e.perm + '.write') && !c.archived_at && <Link className="btn sm" href={`/${k}/novy?client_id=${id}`}>Přidat</Link>}</div>{l.length ? <ul className="rowlist">{l.map((x) => { const o = e.status!.o.find((s) => s.v === x.status); return <li key={x.id}><Link href={`/${k}/${x.id}`}><b>{x.name}</b><span className="small muted">{x.code}{x.total != null && ` · ${fmtMoney(x.total)}`}</span></Link><Badge tone={o?.tone}>{o?.l}</Badge></li>; })}</ul> : <p className="small muted">Zatím nic.</p>}</section>; })}
        {docs.length > 0 && <section className="card"><h2 style={{ marginBottom: 8 }}>Dokumenty</h2><ul className="rowlist">{docs.map((x) => <li key={x.id}><Link href={`/dokumenty/${x.id}`}>{x.title}</Link><span className="small muted">{fmtDate(x.updated_at)}</span></li>)}</ul></section>}
        <Comments list={com} entity="clients" id={id} ctx={ctx} path={`/klienti/${id}`} title="Komunikace s klientem" clientVisible /><Attachments list={att} entity="clients" id={id} write={w} ctx={ctx} path={`/klienti/${id}`} />
        {(c.email || c.phone || c.note) && <section className="card span2"><h2 style={{ marginBottom: 10 }}>Údaje</h2><dl className="kv"><dt>E-mail</dt><dd>{c.email || '—'}</dd><dt>Telefon</dt><dd>{c.phone || '—'}</dd><dt>DIČ</dt><dd>{c.dic || '—'}</dd><dt>Poznámka</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{c.note || '—'}</dd></dl></section>}
      </div>
    </>
  );
}
