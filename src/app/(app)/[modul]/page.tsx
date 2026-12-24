import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { bySlug, today, riskLevel, type Level } from '@/lib/modules';
import { listRows, loadOptions, one, refKinds, type Row, type SP } from '@/lib/entity';
import { PageHead, Empty, Badge } from '@/components/page';
import { EntityTable, Pager } from '@/components/entity/table';
import { Kanban, type Card } from '@/components/entity/kanban';
import { Value } from '@/components/entity/value';
import { fmtDate, fmtMoney } from '@/lib/format';

export async function generateMetadata({ params }: { params: Promise<{ modul: string }> }) { return { title: bySlug((await params).modul)?.title || 'Nenalezeno' }; }

export default async function Page({ params, searchParams }: { params: Promise<{ modul: string }>; searchParams: Promise<SP> }) {
  const def = bySlug((await params).modul); if (!def) notFound();
  const sp = await searchParams; const kan = def.kanban && one(sp.zobrazeni) !== 'seznam' && (one(sp.zobrazeni) === 'kanban' || def.slug === 'zakazky');
  const d = await q(async (tx, ctx) => { if (!ctx.can(def.perm + '.read')) return null; const r = await listRows(tx, ctx, def, sp, kan ? { limit: 500 } : {});
    const filt = def.fields.filter((f) => f.filter); const options = await loadOptions(tx, ctx.org.id, [...refKinds(def, (f) => !!f.filter || !!f.bulk)]);
    const methods = def.table === 'risks' ? (await tx.query('select id, levels from risk_methods where organization_id=$1', [ctx.org.id])).rows as { id: string; levels: Level[] }[] : [];
    return { r, options, filt, ctx, methods }; });
  if (!d) notFound();
  const { r, options, filt, ctx } = d; const w = ctx.can(def.perm + (def.slug === 'metodiky' ? '.approve' : '.write')) && !ctx.clientScope; const t0 = today();
  const cur = (k: string) => one(sp[k]); const keep = (drop: string[]) => new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !drop.includes(k)).map(([k, v]) => [k, one(v)])).toString();
  const cols = def.fields.filter((f) => f.list); const sort = cur('razeni');
  const head = (k: string, l: string) => { const n = sort === k ? '-' + k : k; return <Link href={`?${keep(['razeni', 'strana'])}&razeni=${n}`} style={{ color: 'inherit' }}>{l}{sort === k ? ' ↑' : sort === '-' + k ? ' ↓' : ''}</Link>; };
  const cell = (f: (typeof cols)[number], row: Row) => {
    if (f.k === def.name) return <Link className="rowlink" href={`/${def.slug}/${row.id}`}>{String(row[f.k] ?? '')}</Link>;
    if (def.table === 'risks' && f.k.startsWith('score_')) { const l = riskLevel(row[f.k], d.methods.find((m) => m.id === row.method_id)?.levels); return row[f.k] == null ? '—' : <Badge tone={l?.tone}>{row[f.k]} · {l?.label}</Badge>; }
    if (f.t === 'date' && f.k === (def.dateKey || (def.table === 'assets' ? 'next_inspection_on' : ''))) { const late = row[f.k] && row[f.k] < t0 && !['hotovo', 'dokonceno', 'archivovano', 'odstranena', 'uzavrena', 'uhrazena', 'stornovana', 'vyrazeno', 'uzavreno', 'ztraceno', 'fakturovano', 'predano', 'schvaleny', 'prijata', 'odmitnuta', 'zrusena', 'provedeno', 'vyhodnoceno', 'ukoncena'].includes(row[def.status?.k || '']); return row[f.k] ? <span style={{ color: late ? 'var(--bad)' : undefined, fontWeight: late ? 600 : undefined }}>{fmtDate(row[f.k])}</span> : '—'; }
    return <Value f={f} row={row} link={false} />; };
  const st = (v: string) => def.status?.o.find((o) => o.v === v);
  const filtered = Object.entries(sp).some(([k, v]) => v && !['strana', 'razeni', 'zobrazeni'].includes(k));
  const cards: Card[] = kan ? r.rows.map((x) => ({ id: x.id, status: x[def.status!.k], title: x[def.name], lines: [x.code, x.client_id__l || x.building_id__l, x.assignee_id__l || x.technician_id__l, x.price != null ? fmtMoney(x.price) : '', def.dateKey && x[def.dateKey] ? 'Termín ' + fmtDate(x[def.dateKey]) : ''].filter(Boolean) as string[], badge: (() => { const f = def.fields.find((y) => y.k === 'priority' || y.k === 'severity'); const o = f?.o!.find((y) => y.v === x[f.k]); return o ? { l: o.l, tone: o.tone } : undefined; })(), late: !!(def.dateKey && x[def.dateKey] && x[def.dateKey] < t0 && !['hotovo', 'odstranena', 'uzavrena', 'uzavreno', 'ztraceno', 'fakturovano', 'predano'].includes(x[def.status!.k])) })) : [];
  return <>
    <PageHead title={def.title} sub={def.sub} crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: def.title }]}>
      {def.tabsHint?.map((t) => <Link key={t.href} className="btn" href={t.href}>{t.label}</Link>)}
      {def.slug === 'zarizeni' && <Link className="btn" href="/zarizeni/stitky">QR štítky</Link>}
      {w && def.importable && <Link className="btn" href={`/${def.slug}/import`}>Import</Link>}
      <details className="dd"><summary className="btn">Export</summary><div className="menu"><a href={`/api/export/${def.slug}?format=xlsx&${keep(['strana'])}`}>Excel (XLSX)</a><a href={`/api/export/${def.slug}?format=csv&${keep(['strana'])}`}>CSV</a><a href={`/api/export/${def.slug}?format=pdf&${keep(['strana'])}`}>PDF</a></div></details>
      {w && <Link className="btn primary" href={`/${def.slug}/novy`}>Přidat</Link>}
    </PageHead>
    {def.notice && <p className="notice small">{def.notice}</p>}
    <section className="card">
      {(def.status || def.kanban) && <div className="row" style={{ marginBottom: 14 }}>
        {def.status && !kan && <nav className="tabs" style={{ margin: 0 }} aria-label="Stav"><Link href={`?${keep(['stav', 'strana'])}`} className={!cur('stav') ? 'on' : ''}>Vše</Link>{def.status.o.map((o) => <Link key={o.v} href={`?${keep(['stav', 'strana'])}&stav=${o.v}`} className={cur('stav') === o.v ? 'on' : ''}>{o.l}<span className="dim small" style={{ marginLeft: 5 }}>{r.counts.find((c) => c.s === o.v)?.n || ''}</span></Link>)}</nav>}
        <span className="grow" />{def.kanban && <nav className="tabs" style={{ margin: 0 }} aria-label="Zobrazení"><Link href={`?${keep(['zobrazeni', 'strana'])}&zobrazeni=seznam`} className={!kan ? 'on' : ''}>Seznam</Link><Link href={`?${keep(['zobrazeni', 'strana', 'stav'])}&zobrazeni=kanban`} className={kan ? 'on' : ''}>Kanban</Link></nav>}</div>}
      <form className="filters" role="search">{['stav', 'zobrazeni', 'razeni', 'lhuta', 'budova'].filter((k) => cur(k)).map((k) => <input key={k} type="hidden" name={k} value={cur(k)} />)}
        <input className="input" name="q" defaultValue={cur('q')} placeholder="Hledat…" aria-label="Hledat" />
        {filt.map((f) => <select key={f.k} className="input" name={'f_' + f.k} defaultValue={cur('f_' + f.k)} aria-label={f.l}><option value="">{f.l}: vše</option>{(f.t === 'ref' ? options[f.ref!] || [] : f.o!.map((o) => ({ id: o.v, l: o.l }))).map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}</select>)}
        {def.slug === 'zarizeni' && <select className="input" name="lhuta" defaultValue={cur('lhuta')} aria-label="Lhůta kontroly"><option value="">Lhůta: vše</option><option value="prosla">Prošlá</option><option value="30">Do 30 dnů</option><option value="bez">Bez termínu</option></select>}
        {def.fields.some((f) => f.ref === 'user') && <label className="check small"><input type="checkbox" name="moje" value="1" defaultChecked={cur('moje') === '1'} />Jen moje</label>}
        <button className="btn sm" type="submit">Použít</button>{filtered && <Link className="btn sm ghost" href={`/${def.slug}`}>Zrušit filtry</Link>}</form>
      {r.rows.length === 0 ? <Empty title={filtered ? 'Filtru neodpovídá žádný záznam' : 'Zatím prázdné'} action={w && !filtered ? <Link className="btn primary" href={`/${def.slug}/novy`}>Přidat</Link> : undefined}>{filtered ? 'Upravte nebo zrušte filtr.' : def.empty}</Empty>
        : kan ? <Kanban key={JSON.stringify(cards.map((c) => c.id + c.status))} slug={def.slug} cards={cards} write={w} />
        : <><EntityTable slug={def.slug} options={options} bulk={w && def.fields.some((f) => f.bulk)} heads={[...(def.code ? [{ l: head('code', 'Číslo') }] : []), ...cols.map((f) => ({ l: head(f.k, f.l), num: ['int', 'num', 'money'].includes(f.t) })), ...(def.status && !cols.some((c) => c.k === def.status!.k) ? [{ l: 'Stav' }] : [])]}
          rows={r.rows.map((x) => ({ id: x.id, cells: [...(def.code ? [<span key="c" className="small muted">{x.code}</span>] : []), ...cols.map((f) => cell(f, x)), ...(def.status && !cols.some((c) => c.k === def.status!.k) ? [<Badge key="s" tone={st(x[def.status!.k])?.tone}>{st(x[def.status!.k])?.l}</Badge>] : [])] }))} /><Pager page={r.page} pages={r.pages} n={r.n} qs={keep(['strana'])} /></>}
    </section></>;
}
