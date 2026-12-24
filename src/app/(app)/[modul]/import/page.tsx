import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { bySlug } from '@/lib/modules';
import { PageHead } from '@/components/page';
import { ImportForm } from '@/components/import-form';
export const metadata = { title: 'Import' };
export default async function Page({ params }: { params: Promise<{ modul: string }> }) { const def = bySlug((await params).modul); if (!def?.importable) notFound(); const ok = await q(async (_, c) => c.can(def.perm + '.write') && !c.clientScope); if (!ok) notFound();
  const fs = def.fields.filter((f) => !f.noForm && !['items', 'tplitems', 'checks', 'body'].includes(f.t));
  return <><PageHead title={`Import: ${def.title}`} crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: `/${def.slug}`, label: def.title }, { label: 'Import' }]}><a className="btn" href={`/api/sablona-csv/${def.slug}`}>Stáhnout vzorový soubor</a></PageHead><div className="grid g21"><section className="card"><ImportForm slug={def.slug} /></section><section className="card"><h2 style={{ marginBottom: 10 }}>Sloupce</h2><p className="small muted">Pořadí nerozhoduje, názvy musí odpovídat. Budovy, podlaží a další vazby se zadávají jejich názvem.</p><ul className="small" style={{ paddingLeft: 18, lineHeight: 1.8 }}>{fs.map((f) => <li key={f.k}><b>{f.l}</b>{f.req && f.def === undefined && ' *'}{f.t === 'select' && <span className="muted"> ({f.o!.map((o) => o.l).join(', ')})</span>}{f.t === 'date' && <span className="muted"> (31. 12. 2026 nebo 2026-12-31)</span>}</li>)}</ul></section></div></>; }
