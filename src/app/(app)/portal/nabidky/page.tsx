import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { Badge, Empty, PageHead } from '@/components/page';
import { fmtDate, fmtMoney } from '@/lib/format';
import { bySlug, optLabel, today } from '@/lib/modules';
export const metadata = { title: 'Nabídky' };
export default async function Page() { const d = await q(async (tx, c) => !c.can('quotes.read') ? null : c.clientScope ? (await tx.query("select id, code, title, total, valid_until, status, issued_on from quotes where organization_id=$1 order by created_at desc", [c.org.id])).rows : 'x' as const); if (!d) notFound(); if (d === 'x') redirect('/nabidky'); const st = bySlug('nabidky')!.status!.o; return <><PageHead title="Nabídky" crumbs={[{ href: '/portal', label: 'Přehled' }, { label: 'Nabídky' }]} />{d.length ? <section className="card"><ul className="rowlist">{d.map((x) => { const ex = x.status === 'odeslana' && x.valid_until && x.valid_until < today(); return <li key={x.id}><Link href={`/portal/nabidky/${x.id}`}><b>{x.title}</b><span className="small muted">{x.code} · {fmtMoney(x.total)}{x.valid_until && ` · platí do ${fmtDate(x.valid_until)}`}</span></Link>{x.status === 'odeslana' && !ex ? <Link className="btn sm primary" href={`/portal/nabidky/${x.id}`}>Rozhodnout</Link> : <Badge tone={ex ? '' : st.find((q2) => q2.v === x.status)?.tone}>{ex ? 'Vypršela' : optLabel(st, x.status)}</Badge>}</li>; })}</ul></section> : <section className="card"><Empty title="Zatím žádná nabídka" /></section>}</>; }
