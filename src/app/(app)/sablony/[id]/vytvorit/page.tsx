import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { getRow, loadOptions, one, UUID, type SP } from '@/lib/entity';
import { bySlug } from '@/lib/modules';
import { PageHead } from '@/components/page';
import { DocView } from '@/components/doc-view';
import { renderTemplate } from '@/lib/doc/build';
import { SaveDocForm } from '@/components/save-doc';
export const metadata = { title: 'Dokument ze šablony' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) { const { id } = await params, b = one((await searchParams).budova); if (!UUID.test(id)) notFound(); const bid = UUID.test(b) ? b : null;
  const d = await q(async (tx, c) => { const t = await getRow(tx, bySlug('sablony')!, id); if (!t) return null; return { t, opt: await loadOptions(tx, c.org.id, ['building']), doc: await renderTemplate(tx, c, t, bid), can: c.can('documents.write') }; }); if (!d) notFound(); const qs = `id=${id}${bid ? `&budova=${bid}` : ''}`;
  return <><PageHead title={d.t.name} sub="Náhled dokumentu ze šablony" crumbs={[{ href: '/sablony', label: 'Šablony' }, { href: `/sablony/${id}`, label: d.t.name }, { label: 'Vytvořit' }]}><a className="btn" href={`/api/sablona?${qs}&format=docx`}>DOCX</a><a className="btn primary" href={`/api/sablona?${qs}&format=pdf`}>PDF</a></PageHead>
    <form className="filters noprint"><select className="input" name="budova" defaultValue={bid || ''} aria-label="Budova"><option value="">— bez budovy —</option>{d.opt.building?.map((o) => <option key={o.id} value={o.id}>{o.l} · {o.g}</option>)}</select><button className="btn sm">Doplnit údaje budovy</button></form>
    <div className="detail"><DocView doc={{ ...d.doc, blocks: d.doc.blocks.map((x) => x.t === 'img' ? { ...x, data: undefined } : x) }} /><aside className="stack">{d.can && <section className="card"><h2 style={{ marginBottom: 12 }}>Uložit do dokumentů</h2><SaveDocForm kind="sablona" params={{ id, budova: bid || '' }} title={d.t.name + (bid ? ' – ' + d.opt.building?.find((o) => o.id === bid)?.l : '')} category={d.t.category} building={bid || ''} /></section>}<p className="small dim">Fotografie a logo se vloží do PDF a DOCX.</p></aside></div></>; }
