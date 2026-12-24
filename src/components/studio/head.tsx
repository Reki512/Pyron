import Link from 'next/link';
import { q } from '@/lib/org';
import { BuildingSwitch } from './switch';
export type StudioTab = 'pudorys' | '3d' | 'dvojce' | 'evakuace' | 'pozar';
const TABS: { k: StudioTab; l: string; t: string }[] = [{ k: 'pudorys', l: 'Půdorys', t: 'Kreslení podlaží a zařízení' }, { k: '3d', l: '3D model', t: 'Prostorový model z půdorysů' }, { k: 'dvojce', l: 'Digitální dvojče', t: 'Aktuální stav: kontroly, závady, rizika' }, { k: 'evakuace', l: 'Evakuace', t: 'Kolik času potřebují lidé k odchodu' }, { k: 'pozar', l: 'Požár', t: 'Šíření kouře a tepla' }];
/** Společná hlavička studia: jedna budova, vedle ní záložky toho, co se s ní dá dělat. */
export async function StudioHead({ id, active, sub, children }: { id: string; active: StudioTab; sub?: React.ReactNode; children?: React.ReactNode }) {
  const d = await q(async (tx, c) => ({ list: (await tx.query('select id, name from buildings where organization_id=$1 and (archived_at is null or id=$2) order by name limit 300', [c.org.id, id])).rows as { id: string; name: string }[], tabs: TABS.filter((t) => t.k === 'evakuace' || t.k === 'pozar' ? c.can('simulations.read') : c.can('plans.read')) }));
  return <header className="shead"><div className="row"><BuildingSwitch id={id} base={`/studio/${active}`} list={d.list} /><Link className="small" href={`/objekty/${id}`}>Karta objektu</Link>{sub}</div><div className="row"><nav className="tabs" aria-label="Práce s budovou">{d.tabs.map((t) => <Link key={t.k} href={`/studio/${t.k}?budova=${id}`} className={t.k === active ? 'on' : ''} aria-current={t.k === active ? 'page' : undefined} title={t.t}>{t.l}</Link>)}</nav>{children && <><span className="grow" />{children}</>}</div></header>;
}
