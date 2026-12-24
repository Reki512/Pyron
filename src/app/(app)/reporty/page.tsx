import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { PageHead } from '@/components/page';
import { REPORTS } from '@/lib/doc/build';
import { ConfirmButton } from '@/components/confirm';
import { deleteReportAction } from '@/lib/actions/reports';
export const metadata = { title: 'Reporty' };
export default async function Page() { const d = await q(async (tx, c) => c.can('reports.read') ? { c, saved: c.clientScope ? [] : (await tx.query('select id, name, type, params from report_definitions where organization_id=$1 order by name', [c.org.id])).rows } : null); if (!d) notFound();
  return <><PageHead title="Reporty" sub="Hotové sestavy a vlastní výstupy" crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Reporty' }]}>{!d.c.clientScope && <Link className="btn primary" href="/reporty/vlastni">Sestavit vlastní</Link>}</PageHead>
    {d.saved.length > 0 && <section className="card" style={{ marginBottom: 16 }}><h2 style={{ marginBottom: 10 }}>Uložené</h2><ul className="timeline">{d.saved.map((s) => <li key={s.id}><span className="dot" /><Link href={s.type === 'vlastni' ? `/reporty/vlastni?${new URLSearchParams(s.params)}&ulozeny=${s.id}` : `/reporty/${s.type}?${new URLSearchParams(s.params)}`}>{s.name}</Link>{d.c.can('reports.delete') ? <ConfirmButton action={deleteReportAction} fields={{ id: s.id }} label="×" title="Smazat uložený report?" text={s.name} confirmLabel="Smazat" className="btn icon sm ghost" /> : <span />}</li>)}</ul></section>}
    <div className="grid g3">{REPORTS.filter((r) => d.c.can(r.perm) && !(d.c.clientScope && ['manazer', 'klient', 'zakazky', 'skoleni'].includes(r.k))).map((r) => <Link key={r.k} href={`/reporty/${r.k}`} className="card" style={{ color: 'inherit', textDecoration: 'none' }}><h3>{r.l}</h3><p className="small muted" style={{ margin: '6px 0 0' }}>{r.d}</p></Link>)}</div></>; }
