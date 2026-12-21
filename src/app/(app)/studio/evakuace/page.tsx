import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { PageHead, Empty } from '@/components/page';
import { StudioFrame } from '@/components/studio-frame';
import { ConfirmButton } from '@/components/confirm';
import { deleteScenarioAction } from '@/lib/actions/sim';
import { fmtDateTime, fmtNum } from '@/lib/format';

export const metadata = { title: 'Evacuation Simulation' };
const mmss = (s: number | null | undefined) => s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export default async function Page({ searchParams }: { searchParams: Promise<{ budova?: string; scenar?: string }> }) {
  const sp = await searchParams;
  const uuid = (x?: string) => (x && /^[0-9a-f-]{36}$/.test(x) ? x : null);
  const d = await q(async (tx, ctx) => {
    let scen = null, building = null;
    if (uuid(sp.scenar)) scen = (await tx.query('select * from evacuation_scenarios where id=$1', [sp.scenar])).rows[0] || null;
    const bid = scen?.building_id || uuid(sp.budova);
    if (bid) building = (await tx.query('select b.id, b.name, c.name client from buildings b join clients c on c.id=b.client_id where b.id=$1', [bid])).rows[0] || null;
    const list = (await tx.query(`select e.id, e.name, e.summary, e.updated_at, b.name building, b.id building_id from evacuation_scenarios e join buildings b on b.id=e.building_id
      where e.organization_id=$1 order by e.updated_at desc limit 100`, [ctx.org.id])).rows;
    const buildings = (await tx.query(`select b.id, b.name, c.name client from buildings b join clients c on c.id=b.client_id where b.organization_id=$1 and b.archived_at is null order by c.name, b.name`, [ctx.org.id])).rows;
    return { scen, building, list, buildings, ctx };
  });
  if (!d.ctx.can('simulations.read')) notFound();
  if ((sp.scenar && !d.scen) || (sp.budova && !d.building)) notFound();
  if (d.building) {
    return (
      <>
        <PageHead title={d.scen ? d.scen.name : 'Nový evakuační scénář'} sub={<>Budova <Link href={`/objekty/${d.building.id}`}>{d.building.name}</Link> · {d.building.client}</>}
          crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/studio/evakuace', label: 'Evacuation Simulation' }, { label: d.scen ? d.scen.name : 'Nový scénář' }]}>
          <Link className="btn" href="/studio/evakuace">Zpět na scénáře</Link>
        </PageHead>
        <p className="notice warn small">Orientační agentní prototyp (zjednodušený model na mřížce 0,25 m, jedno patro na výpočet). Výsledky nesmí sloužit k odbornému posouzení budovy a nenahrazují verifikovaný evakuační software. Uložení: tlačítko „Uložit do PYRONu“ v simulátoru.</p>
        <StudioFrame building={d.building.id} buildingName={d.building.name} scenario={d.scen?.id || null} model={d.scen?.model || null} name={d.scen?.name || `Scénář – ${d.building.name}`} canSave={d.ctx.can('simulations.run')} />
      </>
    );
  }
  return (
    <>
      <PageHead title="Evacuation Simulation" sub="Evakuační scénáře budov (orientační prototyp)" crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Evacuation Simulation' }]} />
      <p className="notice warn small">Modul je orientační prototyp pro demonstraci pohybu osob. Profesionální posouzení vyžaduje verifikované algoritmy, validační případy a odborné posouzení (plánováno ve Fázi 4).</p>
      <div className="grid g3" style={{ marginTop: 16 }}>
        {d.ctx.can('simulations.run') && (
          <section className="card">
            <h2 style={{ marginBottom: 12 }}>Nový scénář</h2>
            {d.buildings.length === 0 ? <Empty title="Nejdřív přidejte budovu" action={<Link className="btn primary" href="/objekty/novy">Nová budova</Link>} /> : (
              <form className="form" action="/studio/evakuace" method="get">
                <div className="field"><label htmlFor="sb">Budova</label><select id="sb" className="input" name="budova" required>{d.buildings.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.client}</option>)}</select></div>
                <button className="btn primary" type="submit">Otevřít simulátor</button>
              </form>
            )}
          </section>
        )}
        <section className="card span2">
          <div className="card-head"><h2>Uložené scénáře</h2><span className="meta">{d.list.length}</span></div>
          {d.list.length === 0 ? <Empty title="Zatím žádné scénáře" /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Scénář</th><th>Budova</th><th className="num">Osob</th><th className="num">RSET</th><th className="num">ASET</th><th>Uloženo</th>{d.ctx.can('simulations.run') && <th />}</tr></thead>
              <tbody>{d.list.map((s) => <tr key={s.id}><td><Link className="rowlink" href={`/studio/evakuace?scenar=${s.id}`}>{s.name}</Link></td><td className="small"><Link href={`/objekty/${s.building_id}`}>{s.building}</Link></td>
                <td className="num">{fmtNum(s.summary?.persons)}</td><td className="num">{mmss(s.summary?.rset_s)}</td><td className="num">{mmss(s.summary?.aset_s)}</td><td className="small muted">{fmtDateTime(s.updated_at)}</td>
                {d.ctx.can('simulations.run') && <td className="num"><ConfirmButton action={deleteScenarioAction} fields={{ id: s.id }} label="Smazat" title="Smazat scénář?" text={`Scénář ${s.name} bude trvale smazán.`} confirmLabel="Smazat" className="btn ghost sm" /></td>}</tr>)}</tbody></table></div>
          )}
        </section>
      </div>
    </>
  );
}
