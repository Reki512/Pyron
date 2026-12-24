import Link from 'next/link';
import { q } from '@/lib/org';
import { PageHead, Empty } from '@/components/page';
import { NOTIF } from '@/lib/notif';
import { one, type SP } from '@/lib/entity';
import { fmtDateTime } from '@/lib/format';
import { clearReadAction, openNotificationAction, readAllAction } from '@/lib/actions/me';
export const metadata = { title: 'Oznámení' };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { const sp = await searchParams; const k = NOTIF.some(([x]) => x === one(sp.druh)) ? one(sp.druh) : '', un = one(sp.neprectene) === '1';
  const rows = await q(async (tx, c) => (await tx.query(`select * from notifications where user_id=$1 and organization_id=$2 and ($3='' or kind=$3) and (not $4 or read_at is null) order by created_at desc limit 200`, [c.user.id, c.org.id, k, un])).rows);
  return <><PageHead title="Oznámení" crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Oznámení' }]}><Link className="btn" href="/nastaveni/profil#oznameni">Nastavit</Link><form action={clearReadAction}><button className="btn">Smazat přečtené</button></form><form action={readAllAction}><button className="btn primary">Označit vše jako přečtené</button></form></PageHead>
    <section className="card"><div className="filters"><Link className={'btn sm' + (un ? ' primary' : '')} href={`?${k ? `druh=${k}&` : ''}${un ? '' : 'neprectene=1'}`}>Jen nepřečtená</Link><form className="row">{un && <input type="hidden" name="neprectene" value="1" />}<select className="input" name="druh" defaultValue={k} aria-label="Druh"><option value="">Všechny druhy</option>{NOTIF.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><button className="btn sm">Použít</button></form></div>
      {rows.length === 0 ? <Empty title="Žádná oznámení">Dáme vám vědět o termínech, závadách a úkolech, které se vás týkají.</Empty> : <ul className="timeline">{rows.map((n) => <li key={n.id} style={{ opacity: n.read_at ? 0.65 : 1 }}><span className="dot" style={{ color: n.read_at ? 'var(--line-2)' : n.kind === 'prosle' ? 'var(--bad)' : 'var(--accent)' }} /><form action={openNotificationAction}><input type="hidden" name="id" value={n.id} /><button className="linkbtn"><b style={{ fontWeight: n.read_at ? 500 : 600 }}>{n.title}</b>{n.body && <span className="small muted">{n.body}</span>}</button></form><span className="small muted">{fmtDateTime(n.created_at)}</span></li>)}</ul>}</section></>; }
