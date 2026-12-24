import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { docCats, docOptions } from '@/lib/queries';
import { fileUrl } from '@/lib/storage';
import { isSupabase } from '@/lib/config';
import { PageHead, Badge, Tabs } from '@/components/page';
import { ConfirmButton } from '@/components/confirm';
import { EditDocForm, VersionForm } from '@/components/doc-forms';
import { AuditList } from '@/components/audit-list';
import { Comments, loadComments } from '@/components/entity/shared';
import { acknowledgeAction, deleteDocumentAction, setDocumentStatusAction, trashDocumentAction } from '@/lib/actions/documents';
import { DOC_STATUS, fmtBytes, fmtDateTime, validity } from '@/lib/format';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params; const tab = (await searchParams).tab || '';
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await q(async (tx, ctx) => {
    const doc = (await tx.query(`select d.*, b.name building, c.name client, pa.full_name approver, a.code||' · '||a.name asset from documents d left join assets a on a.id=d.asset_id left join buildings b on b.id=d.building_id
      left join clients c on c.id=d.client_id left join profiles pa on pa.id=d.approved_by where d.id=$1`, [id])).rows[0];
    if (!doc) return null;
    const versions = (await tx.query('select v.*, p.full_name author from document_versions v left join profiles p on p.id=v.created_by where v.document_id=$1 order by v.version desc', [id])).rows;
    const cats = await docCats(tx, ctx.org.id);
    const opts = tab === 'upravit' ? await docOptions(tx, ctx.org.id) : null;
    const audit = tab === 'historie' && ctx.can('audit.read') ? (await tx.query(`select a.*, p.full_name, p.email from audit_logs a left join profiles p on p.id=a.actor_id
      where a.organization_id=$2 and (a.record_id=$1 or a.new_data->>'document_id'=$1::text) order by a.id desc limit 200`, [id, ctx.org.id])).rows : [];
    const acks = (await tx.query('select a.user_id, a.version, a.created_at, coalesce(p.full_name,p.email) who from acknowledgements a left join profiles p on p.id=a.user_id where a.document_id=$1 order by a.created_at desc', [id])).rows; const com = tab === '' ? await loadComments(tx, 'documents', id) : [];
    return { doc, versions, opts, audit, ctx, acks, com, cats };
  });
  if (!d) notFound();
  const { doc, versions, opts, audit, ctx, acks, com, cats } = d; const mine = acks.find((a) => a.user_id === ctx.user.id && a.version === doc.current_version);
  const cur = versions.find((v) => v.version === doc.current_version);
  // Podepsané odkazy se vydávají až po načtení záznamu přes RLS (= uživatel má k dokumentu přístup).
  const view = cur ? await fileUrl(cur) : null, dl = cur ? await fileUrl(cur, { download: true }) : null;
  const vlinks = tab === 'verze' ? Object.fromEntries(await Promise.all(versions.map(async (x) => [x.id, await fileUrl(x, { download: true })] as const))) : {};
  const previewable = cur && (cur.mime_type === 'application/pdf' || /^image\/(png|jpeg|webp)$/.test(cur.mime_type));
  const w = ctx.can('documents.write') && !doc.deleted_at;
  const v = validity(doc.valid_until);
  const st = DOC_STATUS[doc.status];
  const next: Record<string, { to: string; label: string; perm: string }[]> = {
    koncept: [{ to: 'rozpracovany', label: 'Označit jako rozpracovaný', perm: 'documents.write' }, { to: 'ke_schvaleni', label: 'Odeslat ke schválení', perm: 'documents.write' }],
    rozpracovany: [{ to: 'ke_schvaleni', label: 'Odeslat ke schválení', perm: 'documents.write' }],
    ke_schvaleni: [{ to: 'schvaleny', label: 'Schválit', perm: 'documents.approve' }, { to: 'rozpracovany', label: 'Vrátit k přepracování', perm: 'documents.write' }],
    schvaleny: [{ to: 'rozpracovany', label: 'Zrušit schválení', perm: 'documents.approve' }],
  };
  const base = `/dokumenty/${id}`;
  return (
    <>
      <PageHead title={doc.title} sub={<>{cats[doc.category] || 'Bez kategorie'}{doc.asset && <> · <Link href={`/zarizeni/${doc.asset_id}`}>{doc.asset}</Link></>}{doc.building && <> · <Link href={`/objekty/${doc.building_id}`}>{doc.building}</Link></>}{!doc.building && doc.client && <> · <Link href={`/klienti/${doc.client_id}`}>{doc.client}</Link></>}{doc.folder && ` · ${doc.folder}`}</>}
        crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/dokumenty', label: 'Dokumenty' }, { label: doc.title }]}>
        {doc.deleted_at && <Badge tone="bad">V koši</Badge>}
        <Badge tone={st.tone}>{st.label}</Badge>
        {v && <Badge tone={v.tone}>{v.label}</Badge>}
        {dl && <a className="btn" href={dl}>Stáhnout</a>}
        {!doc.deleted_at && (next[doc.status] || []).filter((n) => ctx.can(n.perm)).map((n) => (
          <form key={n.to} action={setDocumentStatusAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={n.to} />
            <button className={'btn ' + (n.to === 'schvaleny' ? 'primary' : '')} type="submit">{n.label}</button></form>
        ))}
        {ctx.can('documents.write') && <ConfirmButton action={trashDocumentAction} fields={{ id, restore: doc.deleted_at ? '1' : '0' }} className="btn" danger={!doc.deleted_at}
          label={doc.deleted_at ? 'Obnovit z koše' : 'Do koše'} title={doc.deleted_at ? 'Obnovit dokument?' : 'Přesunout do koše?'} text={doc.deleted_at ? 'Dokument se vrátí do Dokumentového centra.' : 'Dokument zmizí ze seznamů. Z koše jej lze obnovit.'} confirmLabel={doc.deleted_at ? 'Obnovit' : 'Přesunout do koše'} />}
        {doc.deleted_at && ctx.can('documents.delete') && <ConfirmButton action={deleteDocumentAction} fields={{ id }} label="Trvale smazat" title="Trvale smazat dokument?" text="Smaže se záznam dokumentu i všech verzí. Akci nelze vrátit." confirmLabel="Trvale smazat" />}
      </PageHead>
      <Tabs base={base} tabs={[{ key: '', label: 'Náhled' }, { key: 'verze', label: `Verze (${versions.length})` }, ...(w ? [{ key: 'upravit', label: 'Upravit údaje' }] : []), ...(ctx.can('audit.read') ? [{ key: 'historie', label: 'Historie' }] : [])]} active={tab} />

      {tab === '' && (
        <div className="grid g21">
          <section className="card" style={{ padding: previewable ? 8 : 20 }}>
            {!cur ? <p className="muted">Dokument nemá žádný soubor.</p> : previewable ? (
              cur.mime_type === 'application/pdf'
                ? <iframe src={view!} title={`Náhled ${cur.file_name}`} style={{ width: '100%', height: '70vh', border: 0, borderRadius: 14 }} />
                : <img src={view!} alt={doc.title} style={{ width: '100%', height: 'auto', borderRadius: 14, display: 'block' }} />
            ) : <div className="empty"><h3>Náhled není k dispozici</h3><p>Typ {cur.mime_type}. Soubor si stáhněte.</p>{dl && <a className="btn primary" href={dl}>Stáhnout {cur.file_name}</a>}</div>}
          </section>
          <div className="stack"><section className="card">
            <h2 style={{ marginBottom: 12 }}>Metadata</h2>
            <dl className="kv" style={{ gridTemplateColumns: '120px 1fr' }}>
              <dt>Soubor</dt><dd>{cur ? `${cur.file_name} (${fmtBytes(cur.size_bytes)})` : '—'}</dd>
              <dt>Verze</dt><dd>{doc.current_version || '—'}</dd>
              <dt>Stav</dt><dd>{st.label}{doc.approved_at && <div className="small muted">schválil(a) {doc.approver || '—'}, {fmtDateTime(doc.approved_at)}</div>}</dd>
              <dt>Platnost do</dt><dd>{v?.label || '—'}</dd>
              <dt>Štítky</dt><dd>{doc.tags?.length ? doc.tags.join(', ') : '—'}</dd>
              <dt>SHA-256</dt><dd className="small" style={{ fontFamily: 'monospace' }}>{cur ? cur.sha256.slice(0, 16) + '…' : '—'}</dd>
              <dt>Vytvořeno</dt><dd>{fmtDateTime(doc.created_at)}</dd>
              <dt>Změněno</dt><dd>{fmtDateTime(doc.updated_at)}</dd>
              <dt>Popis</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{doc.description || '—'}</dd>
            </dl>
          </section></div>
          <div className="stack">{cur && doc.status === 'schvaleny' && <section className="card"><h2 style={{ marginBottom: 8 }}>Seznámení s dokumentem</h2>{mine ? <p className="notice small" style={{ margin: 0 }}>Potvrdili jste, že verzi {doc.current_version} znáte ({fmtDateTime(mine.created_at)}).</p> : <><p className="small muted">Přečtěte si dokument a potvrďte, že jste se s ním seznámili.</p><form action={acknowledgeAction}><input type="hidden" name="id" value={id} /><button className="btn primary">Potvrzuji, že dokument znám</button></form></>}{!ctx.clientScope && acks.length > 0 && <ul className="rowlist" style={{ marginTop: 12 }}>{acks.map((a, i) => <li key={i}><span className="small">{a.who}</span><span className="small muted">verze {a.version}, {fmtDateTime(a.created_at)}</span></li>)}</ul>}</section>}
          <Comments list={com} entity="documents" id={id} ctx={ctx} path={base} title="Dotazy k dokumentu" /></div>
        </div>
      )}

      {tab === 'verze' && (
        <div className="grid g2">
          <section className="card span2">
            <h2 style={{ marginBottom: 12 }}>Historie verzí</h2>
            <div className="table-wrap"><table className="table"><thead><tr><th>Verze</th><th>Soubor</th><th>Velikost</th><th>Poznámka</th><th>Autor</th><th>Nahráno</th><th /></tr></thead>
              <tbody>{versions.map((x) => <tr key={x.id}><td><b>v{x.version}</b>{x.version === doc.current_version && <> <Badge tone="info">aktuální</Badge></>}</td><td className="small">{x.file_name}</td><td className="small">{fmtBytes(x.size_bytes)}</td><td className="small">{x.note || '—'}</td><td className="small">{x.author || '—'}</td><td className="small muted">{fmtDateTime(x.created_at)}</td>
                <td className="num"><a className="btn ghost sm" href={vlinks[x.id] || '#'}>Stáhnout</a></td></tr>)}</tbody></table></div>
          </section>
          {w && <section className="card"><h2 style={{ marginBottom: 12 }}>Nahrát novou verzi</h2><VersionForm id={id} direct={isSupabase()} /></section>}
        </div>
      )}

      {tab === 'upravit' && opts && <section className="card"><EditDocForm d={doc} buildings={opts.buildings} clients={opts.clients} cats={cats} /></section>}
      {tab === 'historie' && <section className="card"><h2 style={{ marginBottom: 12 }}>Historie změn</h2><AuditList rows={audit} /></section>}
    </>
  );
}
