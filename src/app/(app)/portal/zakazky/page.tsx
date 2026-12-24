import { redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { Badge, Empty, PageHead } from '@/components/page';
import { fmtDate } from '@/lib/format';
import { bySlug, optLabel } from '@/lib/modules';
export const metadata = { title: 'Zakázky' };
export default async function Page() { const d = await q(async (tx, c) => c.clientScope ? (await tx.query('select * from portal_jobs() where organization_id=$1', [c.org.id])).rows : null); if (!d) redirect('/zakazky'); const st = bySlug('zakazky')!.status!.o; return <><PageHead title="Zakázky" sub="Co pro vás správce právě dělá a co už je hotové" crumbs={[{ href: '/portal', label: 'Přehled' }, { label: 'Zakázky' }]} />{d.length ? <div className="stack">{d.map((j) => <section key={j.id} className="card"><div className="row"><h2 className="grow">{j.title}</h2><Badge tone={st.find((x) => x.v === j.status)?.tone}>{optLabel(st, j.status)}</Badge></div><p className="small muted">{[j.code, j.building, j.start_on && `od ${fmtDate(j.start_on)}`, j.due_on && `termín ${fmtDate(j.due_on)}`, j.technician && `řeší ${j.technician}`].filter(Boolean).join(' · ')}</p>{j.outputs && <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{j.outputs}</p>}</section>)}</div> : <section className="card"><Empty title="Zatím žádná zakázka">Jakmile správce začne s prací, uvidíte tady její průběh.</Empty></section>}</>; }
