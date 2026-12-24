import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { PageHead, Empty } from '@/components/page';
import { NativeSim } from '@/components/native-sim';
import { ConfirmButton } from '@/components/confirm';
import { deleteScenarioAction } from '@/lib/actions/sim';
import { fmtDateTime, fmtNum, mmss } from '@/lib/format';
import { SAMPLE_NAME } from '@/lib/sample-house';
import { SampleButton } from '@/components/studio/sample-button';
import { planToSim } from '@/lib/plan-sim';
import type { PlanData } from '@/lib/plan';

export const metadata = { title: 'Simulace evakuace' };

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
    const pl = building && ctx.can('plans.read') ? (await tx.query("select f.id, f.name, f.level, coalesce(f.height_m,3) height, p.data from floors f join floor_plans p on p.floor_id=f.id where f.building_id=$1 order by f.level", [building.id])).rows.map((x) => ({ id: x.id, name: x.name, level: x.level, height: Number(x.height), els: (x.data as PlanData).elements })) : [];
    const cap = pl.length ? Object.fromEntries((await tx.query('select r.id, r.capacity_persons n from rooms r join floors f on f.id=r.floor_id where f.building_id=$1 and r.capacity_persons>0', [building.id])).rows.map((x) => [x.id, x.n])) : {};
    return { sample: ctx.can('objects.write') && ctx.can('plans.write') && ctx.can('clients.write') && !ctx.clientScope && !buildings.some((b) => b.name === SAMPLE_NAME), scen, building, list, buildings, ctx, plan: pl.length ? planToSim(pl, `Scénář – ${building.name}`, building.name, cap) : null };
  });
  if (!d.ctx.can('simulations.read')) notFound();
  if ((sp.scenar && !d.scen) || (sp.budova && !d.building)) notFound();
  if (d.scen?.model?.imported) redirect(`/studio/kombinace?evak=${d.scen.id}`);
  if (d.building) {
    return (
      <>
        <PageHead title={d.scen ? d.scen.name : 'Nový evakuační scénář'} sub={<>Budova <Link href={`/objekty/${d.building.id}`}>{d.building.name}</Link> · {d.building.client}</>}
          crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/studio/evakuace', label: 'Simulace evakuace' }, { label: d.scen ? d.scen.name : 'Nový scénář' }]}>
          {d.scen && <Link className="btn" href={`/reporty/sim_evak?evac=${d.scen.id}`}>Report</Link>}{d.scen && <Link className="btn" href={`/studio/kombinace?evak=${d.scen.id}`}>Spojit s požárem</Link>}<Link className="btn" href="/studio/evakuace">Všechny scénáře</Link>
        </PageHead>
        <p className="notice warn small">Orientační model pohybu osob na mřížce 0,25 m, každé patro zvlášť. Výsledky nejsou ověřené proti validačním případům a nenahrazují odborné posouzení.</p>{!d.scen && !d.plan && <p className="notice small">Budova zatím nemá půdorys. <Link href={`/studio/pudorys?budova=${d.building.id}`}>Nakreslete ho</Link> a simulátor ho převezme, nebo půdorys vytvořte přímo tady.</p>}
        <NativeSim building={d.building.id} buildingName={d.building.name} scenario={d.scen?.id || null} model={d.scen?.model || null} plan={d.plan} name={d.scen?.name || `Scénář – ${d.building.name}`} canSave={d.ctx.can('simulations.run')} />
      </>
    );
  }
  return (
    <>
      <PageHead title="Simulace evakuace" sub="Kolik času potřebují lidé k opuštění budovy" crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Simulace evakuace' }]} />
      <p className="notice warn small">Orientační výpočet pro návrh a porovnání variant. Pro odborné posouzení použijte ověřený software; jeho výsledky můžete vložit v Porovnání simulací.</p>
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
            {d.sample && <div style={{ marginTop: 10 }}><SampleButton base="/studio/evakuace" className="btn sm" /></div>}
          </section>
        )}
        <section className="card span2">
          <div className="card-head"><h2>Uložené scénáře</h2><span className="meta">{d.list.length}</span></div>
          {d.list.length === 0 ? <Empty title="Zatím žádné scénáře" /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Scénář</th><th>Budova</th><th className="num">Osob</th><th className="num">Čas evakuace</th><th className="num">Zadaný ASET</th><th>Uloženo</th>{d.ctx.can('simulations.run') && <th />}</tr></thead>
              <tbody>{d.list.map((s) => <tr key={s.id}><td><Link className="rowlink" href={`/studio/evakuace?scenar=${s.id}`}>{s.name}</Link>{s.summary?.imported && <span className="small muted"> · vloženo z {s.summary.source}</span>}</td><td className="small"><Link href={`/objekty/${s.building_id}`}>{s.building}</Link></td>
                <td className="num">{fmtNum(s.summary?.persons)}</td><td className="num">{mmss(s.summary?.rset_s)}</td><td className="num">{mmss(s.summary?.aset_s)}</td><td className="small muted">{fmtDateTime(s.updated_at)}</td>
                {d.ctx.can('simulations.run') && <td className="num"><ConfirmButton action={deleteScenarioAction} fields={{ id: s.id }} label="Smazat" title="Smazat scénář?" text={`Scénář ${s.name} bude trvale smazán.`} confirmLabel="Smazat" className="btn ghost sm" /></td>}</tr>)}</tbody></table></div>
          )}
        </section>
      </div>
    </>
  );
}
