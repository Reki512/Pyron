import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrgCtx } from '@/lib/org';
import { chaptersFor, slugOf } from '@/lib/manual';
import { PageHead } from '@/components/page';
import { Rich } from '@/components/manual';
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const c = [...chaptersFor(false), ...chaptersFor(true)].find((x) => x.id === id); return { title: c ? `${c.title} – nápověda` : 'Nápověda' }; }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const all = chaptersFor(!!(await getOrgCtx()).clientScope), i = all.findIndex((c) => c.id === id); if (i < 0) notFound(); const c = all[i], prev = all[i - 1], next = all[i + 1];
  return <><PageHead title={c.title} sub={c.lead} crumbs={[{ href: '/napoveda', label: 'Nápověda' }, { label: c.title }]} />
    <div className="man"><nav className="man-toc" aria-label="Obsah kapitoly"><b className="small muted">V této kapitole</b>{c.secs.map((s) => <a key={s.h} href={`#${slugOf(s.h)}`}>{s.h}</a>)}</nav>
      <article className="card man-body">{c.secs.map((s) => <section key={s.h} id={slugOf(s.h)}><h2>{s.h}</h2>{s.p && <p><Rich s={s.p} /></p>}
        {s.steps && <ol>{s.steps.map((x) => <li key={x}><span><Rich s={x} /></span></li>)}</ol>}{s.list && <ul>{s.list.map((x) => <li key={x}><Rich s={x} /></li>)}</ul>}
        {s.tip && <p className="notice"><b>Tip: </b><Rich s={s.tip} /></p>}{s.warn && <p className="notice warn"><b>Pozor: </b><Rich s={s.warn} /></p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.shot && <figure className={s.shot === 'teren' || s.shot === 'portal' ? 'tall' : ''}><a href={`/manual/${s.shot}.jpg`} target="_blank" rel="noopener" aria-label="Otevřít obrázek ve větší velikosti"><img src={`/manual/${s.shot}.jpg`} alt={s.cap || s.h} loading="lazy" /></a><figcaption>{s.cap} Na snímku jsou ukázková data.</figcaption></figure>}
        {s.go && <p><Link className="btn" href={s.go[0]}>{s.go[1]}</Link></p>}</section>)}
        <div className="man-next">{prev ? <Link href={`/napoveda/${prev.id}`}><span className="small muted">Předchozí</span><b>{prev.title}</b></Link> : <span />}{next && <Link href={`/napoveda/${next.id}`} style={{ textAlign: 'right' }}><span className="small muted">Další</span><b>{next.title}</b></Link>}</div></article></div></>;
}
