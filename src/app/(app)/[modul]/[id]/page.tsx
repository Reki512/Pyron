import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { bySlug } from '@/lib/modules';
import { customFields, getRow, UUID } from '@/lib/entity';
import { PageHead, Badge } from '@/components/page';
import { ConfirmButton } from '@/components/confirm';
import { Value } from '@/components/entity/value';
import { Attachments, Comments, loadAttachments, loadComments } from '@/components/entity/shared';
import { panels } from '@/components/entity/panels';
import { AuditList } from '@/components/audit-list';
import { deleteEntityAction, setStatusAction } from '@/lib/actions/entity';
import { fmtDateTime } from '@/lib/format';

export default async function Page({ params }: { params: Promise<{ modul: string; id: string }> }) {
  const { modul, id } = await params; const def = bySlug(modul); if (!def || !UUID.test(id)) notFound();
  const h = await headers(), host = h.get('x-forwarded-host') || h.get('host') || '', origin = `${h.get('x-forwarded-proto') || (/^(localhost|127\.)/.test(host) ? 'http' : 'https')}://${host}`;
  const d = await q(async (tx, ctx) => {
    const r = await getRow(tx, def, id); if (!r) return null; const sys = !r.organization_id; const w = ctx.can(def.perm + (def.slug === 'metodiky' ? '.approve' : '.write')) && !ctx.clientScope && !sys; const col = !def.internalOnly || def.perm !== 'academy';
    const pan = await panels(def.slug, { tx, ctx, r, w, origin }); const hasFiles = def.table !== 'risk_methods' && !sys; const canSee = ctx.can(def.perm + '.read');
    return { r, ctx, w, pan, sys, cf: await customFields(tx, ctx.org.id, def), att: hasFiles && canSee ? await loadAttachments(tx, def.table, id) : null, com: hasFiles && canSee && col ? await loadComments(tx, def.table, id) : null,
      who: (await tx.query('select coalesce(full_name,email) n from profiles where id=$1', [r.created_by])).rows[0]?.n, appr: r.approved_by ? (await tx.query('select coalesce(full_name,email) n from profiles where id=$1', [r.approved_by])).rows[0]?.n : null,
      audit: ctx.can('audit.read') ? (await tx.query('select a.*, p.full_name, p.email from audit_logs a left join profiles p on p.id=a.actor_id where a.record_id=$1 order by a.id desc limit 40', [id])).rows : [] };
  });
  if (!d) notFound(); const { r, ctx, w, pan } = d; const st = def.status; const cur = st?.o.find((o) => o.v === r[st.k]); const path = `/${modul}/${id}`;
  const own = def.slug === 'ukoly' && r.assignee_id === ctx.user.id; const locked = (def.slug === 'nabidky' || def.slug === 'faktury') && r.status !== 'koncept' || (def.slug === 'kontroly' && ['dokonceno', 'archivovano'].includes(r.status));
  const next = (w || own) && st ? st.next[r[st.k]] || [] : []; const allowed = next.filter((n) => !(st!.approve?.includes(n) || st!.approve?.includes(r[st!.k])) || ctx.can(def.perm + '.approve')).filter((n) => !(def.slug === 'kontroly' && n === 'ke_schvaleni'));
  const lab = (n: string) => st!.labels?.[`${r[st!.k]}>${n}`] || st!.labels?.[n] || st!.o.find((o) => o.v === n)!.l; const ix = (v: string) => st!.o.findIndex((o) => o.v === v); const mainNext = st && !st.noMain && !(def.slug === 'kontroly' && r.status === 'naplanovano') ? allowed.find((n) => ix(n) > ix(r[st.k])) : undefined; const rest = allowed.filter((n) => n !== mainNext);
  const Go = ({ n, cls }: { n: string; cls: string }) => <ConfirmButton action={setStatusAction} fields={{ slug: modul, id, to: n }} label={lab(n)} title={`${lab(n)}?`} text={`Stav se změní z „${cur?.l}“ na „${st!.o.find((o) => o.v === n)!.l}“.`} confirmLabel="Potvrdit" danger={false} className={cls} />;
  const secs = Array.from(new Set(def.fields.map((f) => f.sec || ''))); const skip = new Set([def.name, st?.k, 'body', 'items', 'checklist', 'code']); const body = secs.map((s) => ({ s, fs: def.fields.filter((f) => (f.sec || '') === s && !skip.has(f.k) && !(f.t === 'items' || f.t === 'tplitems') && !(f.noForm && r[f.k] == null) && (r[f.k] != null && r[f.k] !== '' || (!f.sec && !f.noForm))) })).filter((x) => x.fs.length);
  const details = <section className="card"><h2 style={{ marginBottom: 12 }}>Údaje</h2>{body.map((x) => <div key={x.s}>{x.s && <h3 className="sec">{x.s}</h3>}<dl className="kv">{x.fs.map((f) => [<dt key={'t' + f.k}>{f.l}</dt>, <dd key={'d' + f.k}><Value f={f} row={r} link={!ctx.clientScope || ['building', 'asset', 'inspection', 'defect', 'risk', 'drill', 'incident'].includes(f.ref || '')} /></dd>])}</dl></div>)}{d.cf.length > 0 && <><h3 className="sec">Vlastní pole</h3><dl className="kv">{d.cf.map((c) => { const v = r.custom?.[c.key]; return [<dt key={'t' + c.key}>{c.label}</dt>, <dd key={'d' + c.key}>{v == null || v === '' ? '—' : typeof v === 'boolean' ? (v ? 'Ano' : 'Ne') : String(v)}</dd>]; })}</dl></>}</section>;
  return <>
    <PageHead title={r[def.name]} sub={<span className="row" style={{ gap: 8 }}>{r.code && <span>{r.code}</span>}{cur && <Badge tone={cur.tone}>{cur.l}</Badge>}{r.building_id__l && <Link href={`/objekty/${r.building_id}`}>{r.building_id__l}</Link>}{d.sys && <Badge>systémový záznam</Badge>}</span>} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: `/${modul}`, label: def.title }, { label: r.code || r[def.name] }]}>
      {pan.actions}{mainNext && <Go n={mainNext} cls={'btn' + (pan.actions ? '' : ' primary')} />}{rest.length > 0 && <details className="dd"><summary className="btn">Změnit stav</summary><div className="menu">{rest.map((n) => <Go key={n} n={n} cls="" />)}</div></details>}
      {w && !locked && <Link className="btn" href={`${path}/upravit`}>Upravit</Link>}
      <details className="dd"><summary className="btn icon" aria-label="Další akce">⋯</summary><div className="menu">{def.pdf && <><a href={`/api/export/${modul}?id=${id}&format=pdf`}>Stáhnout PDF</a><a href={`/api/export/${modul}?id=${id}&format=docx`}>Stáhnout DOCX</a></>}{w && <Link href={`/${modul}/novy?kopie=${id}`}>Vytvořit kopii</Link>}{ctx.can(def.delPerm || def.perm + '.delete') && !ctx.clientScope && !d.sys && !(def.slug === 'faktury' && r.status !== 'koncept') && <ConfirmButton action={deleteEntityAction} fields={{ slug: modul, id }} label="Smazat" title="Trvale smazat záznam?" text={`${r.code || ''} ${r[def.name]} bude smazán včetně navázaných údajů. Akci nelze vrátit.`} confirmLabel="Smazat" className="danger-item" />}{!def.pdf && !w && <span className="small muted" style={{ padding: 8 }}>Žádné další akce</span>}</div></details>
    </PageHead>
    <div className="detail"><div className="stack">{pan.bodyFirst ? <>{pan.main}{details}</> : <>{details}{pan.main}</>}{d.com && <Comments list={d.com} entity={def.table} id={id} ctx={ctx} path={path} />}</div>
      <aside className="stack">{pan.side}{d.att && <Attachments list={d.att} entity={def.table} id={id} write={w || (!!ctx.clientScope && def.slug === 'zavady')} ctx={ctx} path={path} kinds={def.slug === 'zavady' ? [{ v: 'soubor', l: 'Dokumentace závady' }, { v: 'dukaz', l: 'Důkaz o odstranění' }] : undefined} />}
        {d.audit.length > 0 && <section className="card"><details><summary><h2 style={{ display: 'inline' }}>Historie změn</h2></summary><div style={{ marginTop: 10 }}><AuditList rows={d.audit} /></div></details></section>}
        <p className="small dim" style={{ margin: '0 4px' }}>Vytvořeno {fmtDateTime(r.created_at)}{d.who && `, ${d.who}`}{r.updated_at && <><br />Změněno {fmtDateTime(r.updated_at)}</>}{d.appr && <><br />Schválil {d.appr}, {fmtDateTime(r.approved_at)}</>}</p></aside></div></>;
}
