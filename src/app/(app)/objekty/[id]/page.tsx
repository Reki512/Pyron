import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { Box, ChevronDown } from 'lucide-react';
import { PageHead, Empty, Badge, Tabs } from '@/components/page';
import { ConfirmButton } from '@/components/confirm';
import { FloorForm, RoomForm } from '@/components/inline-forms';
import { archiveBuildingAction, deleteBuildingAction, deleteFloorAction, deleteRoomAction, duplicateBuildingAction } from '@/lib/actions/objects';
import { DOC_CATEGORIES, DOC_STATUS, fmtDate, fmtDateTime, fmtNum, validity } from '@/lib/format';
import { AuditList } from '@/components/audit-list';
import { bySlug } from '@/lib/modules';
import { listRows, type Row } from '@/lib/entity';
import { Value } from '@/components/entity/value';
import { Attachments, loadAttachments } from '@/components/entity/shared';
import { PlanSvg } from '@/components/doc-view';
import type { PlanData } from '@/lib/plan';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params; const tab = (await searchParams).tab || '';
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await q(async (tx, ctx) => {
    const b = (await tx.query(`select b.*, s.name site_name, c.name client_name, c.id client_id from buildings b join sites s on s.id=b.site_id join clients c on c.id=b.client_id where b.id=$1`, [id])).rows[0];
    if (!b) return null;
    const floors = (await tx.query('select * from floors where building_id=$1 order by level desc', [id])).rows;
    const rooms = (await tx.query('select r.* from rooms r join floors f on f.id=r.floor_id where f.building_id=$1 order by r.code nulls last, r.name', [id])).rows;
    const docs = ctx.can('documents.read') ? (await tx.query('select id, title, category, status, valid_until, current_version, updated_at from documents where building_id=$1 and deleted_at is null order by updated_at desc', [id])).rows : [];
    const sims = ctx.can('simulations.read') ? (await tx.query('select id, name, summary, updated_at from evacuation_scenarios where building_id=$1 order by updated_at desc', [id])).rows : [];
    const cnt = async (ok: boolean, sql: string) => ok ? (await tx.query(sql, [id])).rows[0].n as number : 0;
    const n = { assets: await cnt(ctx.can('assets.read'), "select count(*)::int n from assets where building_id=$1 and status<>'vyrazeno'"), late: await cnt(ctx.can('assets.read'), "select count(*)::int n from assets where building_id=$1 and status<>'vyrazeno' and next_inspection_on<current_date"), insp: await cnt(ctx.can('inspections.read'), 'select count(*)::int n from inspections where building_id=$1'), defects: await cnt(ctx.can('defects.read'), "select count(*)::int n from defects where building_id=$1 and status not in ('odstranena','uzavrena')"), risks: await cnt(ctx.can('risks.read'), "select count(*)::int n from risks where building_id=$1 and status<>'archivovano'"), pu: await cnt(ctx.can('plans.read'), 'select count(*)::int n from fire_compartments where building_id=$1'), models: await cnt(ctx.can('plans.read'), 'select count(*)::int n from models_3d where building_id=$1') };
    const list = async (slug: string, sp = {}) => { const df = bySlug(slug)!; return ctx.can(df.perm + '.read') ? (await listRows(tx, ctx, df, { budova: id, ...sp }, { limit: 200 })).rows : []; };
    const recs: Record<string, Row[]> = tab === 'ochrana' ? { zarizeni: await list('zarizeni'), kontroly: await list('kontroly'), zavady: await list('zavady'), rizika: await list('rizika'), incidenty: await list('incidenty'), cviceni: await list('cviceni') } : {};
    const plans = ctx.can('plans.read') && (tab === 'pudorysy' || tab === '') ? (await tx.query('select f.id, f.name, f.level, p.data, p.revision from floors f left join floor_plans p on p.floor_id=f.id where f.building_id=$1 order by f.level desc', [id])).rows as { id: string; name: string; level: number; data: PlanData | null; revision: number | null }[] : [];
    const att = tab === '' ? await loadAttachments(tx, 'buildings', id) : [];
    const audit = tab === 'historie' && ctx.can('audit.read') ? (await tx.query(`select a.*, p.full_name, p.email from audit_logs a left join profiles p on p.id=a.actor_id
        where a.organization_id=$2 and (a.record_id=$1 or a.new_data->>'building_id'=$1::text or a.old_data->>'building_id'=$1::text
          or a.record_id in (select id from rooms where floor_id in (select id from floors where building_id=$1)))
        order by a.id desc limit 200`, [id, ctx.org.id])).rows : [];
    const hasPlan = (await tx.query("select exists(select 1 from floor_plans where building_id=$1 and jsonb_array_length(data->'elements')>0) x", [id])).rows[0].x as boolean;
    return { b, floors, rooms, docs, sims, audit, ctx, n, recs, plans, att, hasPlan };
  });
  if (!d) notFound();
  const { b, floors, rooms, docs, sims, audit, ctx, n, recs, plans, att, hasPlan } = d;
  const w = ctx.can('objects.write');
  const base = `/objekty/${id}`;
  const totalRoomArea = rooms.reduce((a, r) => a + (r.area_m2 || 0), 0);
  const tabs = [{ key: '', label: 'Přehled' }, { key: 'podlazi', label: `Podlaží a místnosti (${floors.length})` },
    ...(ctx.can('assets.read') ? [{ key: 'ochrana', label: 'Požární ochrana' }] : []),
    ...(ctx.can('plans.read') ? [{ key: 'pudorysy', label: 'Půdorysy a 3D' }] : []),
    ...(ctx.can('documents.read') ? [{ key: 'dokumenty', label: `Dokumenty (${docs.length})` }] : []),
    ...(ctx.can('simulations.read') ? [{ key: 'simulace', label: `Simulace (${sims.length})` }] : []),
    ...(ctx.can('audit.read') ? [{ key: 'historie', label: 'Historie změn' }] : [])];
  return (
    <>
      <PageHead title={b.name} sub={<>{b.address || 'Adresa nevyplněna'} · <Link href={`/klienti/${b.client_id}`}>{b.client_name}</Link> · {b.site_name}</>}
        crumbs={[{ href: '/prehled', label: 'Pyron' }, { href: '/objekty', label: 'Objekty' }, { label: b.name }]}>
        {b.archived_at && <Badge tone="warn">Archivováno {fmtDate(b.archived_at)}</Badge>}
        {ctx.can('reports.read') && <Link className="btn" href={`/reporty/objekt?building=${id}`}>Report</Link>}
        {w && <Link className="btn" href={`${base}/upravit`}>Upravit</Link>}
        {w && <details className="dd"><summary className="btn">Další<ChevronDown size={14} /></summary><div className="menu">
        {w && <ConfirmButton action={duplicateBuildingAction} fields={{ id }} className="btn ghost" danger={false} label="Duplikovat" title="Vytvořit kopii budovy?" text="Zkopírují se údaje budovy, podlaží a místnosti. Dokumenty a simulace se nekopírují." confirmLabel="Vytvořit kopii" />}
        {w && <ConfirmButton action={archiveBuildingAction} fields={{ id, on: b.archived_at ? '0' : '1' }} className="btn ghost" danger={!b.archived_at}
          label={b.archived_at ? 'Obnovit' : 'Archivovat'} title={b.archived_at ? 'Obnovit budovu z archivu?' : 'Archivovat budovu?'}
          text={b.archived_at ? 'Budova se vrátí mezi aktivní objekty.' : 'Budova zmizí z aktivních přehledů. Data, dokumenty i historie zůstanou zachovány.'} confirmLabel={b.archived_at ? 'Obnovit' : 'Archivovat'} />}
        {b.archived_at && ctx.can('objects.delete') && <ConfirmButton action={deleteBuildingAction} fields={{ id }} label="Trvale smazat" title="Trvale smazat budovu?" text="Smažou se i podlaží, místnosti a evakuační scénáře budovy. Dokumenty zůstanou, ale ztratí vazbu na budovu. Akci nelze vrátit." confirmLabel="Trvale smazat" />}
        </div></details>}
        {ctx.can('plans.read') && !b.archived_at && <Link className="btn primary" href={`/studio/${hasPlan ? '3d' : 'pudorys'}?budova=${id}`}><Box size={16} />{hasPlan ? 'Otevřít ve 3D' : 'Nakreslit půdorys'}</Link>}
      </PageHead>
      <Tabs base={base} tabs={tabs} active={tab} />

      {tab === '' && (
        <div className="grid g3">
          {([['Zařízení', n.assets, n.late ? `${n.late} po termínu kontroly` : 'kontroly v pořádku', '?tab=ochrana', n.late], ['Otevřené závady', n.defects, `kontrol v evidenci: ${n.insp}`, `/zavady?budova=${id}&otevrene=1`, n.defects], ['Podlaží a místnosti', floors.length, `${rooms.length} místností, ${fmtNum(totalRoomArea, 1)} m²`, '?tab=podlazi', 0]] as [string, number, string, string, number][]).map(([l, v, hint, h, bad]) => <Link key={l} href={h.startsWith('?') ? base + h : h} className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><small>{l}</small><b style={{ color: bad ? 'var(--bad)' : undefined }}>{v}</b><span className="hint">{hint}</span></Link>)}
          <section className="card span2">
            <h2 style={{ marginBottom: 12 }}>Karta objektu</h2>
            <dl className="kv">
              <dt>Typ objektu</dt><dd>{b.building_type || '—'}</dd>
              <dt>Účel využití</dt><dd>{b.purpose || '—'}</dd>
              <dt>Rok výstavby</dt><dd>{b.year_built || '—'}</dd>
              <dt>Podlahová plocha</dt><dd>{b.floor_area_m2 != null ? `${fmtNum(b.floor_area_m2, 2)} m²` : '—'}</dd>
              <dt>Kapacita osob</dt><dd>{fmtNum(b.capacity_persons)}</dd>
              <dt>Vlastník</dt><dd>{b.owner_name || '—'}</dd>
              <dt>Správce</dt><dd>{b.manager_name || '—'}</dd>
              <dt>Odpovědné osoby</dt><dd>{b.responsible_persons || '—'}</dd>
              <dt>GPS</dt><dd>{b.gps_lat != null ? <>{String(b.gps_lat).replace('.', ',')}, {String(b.gps_lng).replace('.', ',')} · <a href={`https://www.openstreetmap.org/?mlat=${b.gps_lat}&mlon=${b.gps_lng}#map=18/${b.gps_lat}/${b.gps_lng}`} target="_blank" rel="noopener noreferrer">Zobrazit na mapě</a></> : '—'}</dd>
              <dt>Poznámka</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{b.note || '—'}</dd>
            </dl>
          </section>
          <div className="stack">
            {ctx.can('plans.read') && <section className="card"><div className="card-head"><h2>Půdorys</h2><Link className="meta" href={`${base}?tab=pudorysy`}>Všechna podlaží</Link></div>{plans.find((p) => p.data?.elements.length) ? <Link href={`/studio/dvojce?budova=${id}`}><PlanSvg els={plans.find((p) => p.data?.elements.length)!.data!.elements} /></Link> : <p className="small muted">Zatím není zakreslený.</p>}{w && !ctx.clientScope && ctx.can('plans.write') && <Link className="btn sm" style={{ marginTop: 10 }} href={`/studio/pudorys?budova=${id}`}>Otevřít editor</Link>}</section>}
            <Attachments list={att} entity="buildings" id={id} write={w && !ctx.clientScope} ctx={ctx} path={base} title="Fotogalerie" />
          </div>
        </div>
      )}

      {tab === 'ochrana' && <div className="stack">{(['zarizeni', 'kontroly', 'zavady', 'rizika', 'incidenty', 'cviceni'] as const).map((sl) => { const df = bySlug(sl)!; if (!ctx.can(df.perm + '.read')) return null; const l = recs[sl] || [], cs = df.fields.filter((f) => f.list && f.k !== 'building_id').slice(0, 5); return <section key={sl} className="card"><div className="card-head"><h2>{df.title}</h2><span className="badge">{l.length}{l.length === 200 ? '+' : ''}</span><span className="grow" />{l.length > 8 && <Link className="btn sm ghost" href={`/${sl}?budova=${id}`}>Zobrazit vše</Link>}{ctx.can(df.perm + '.write') && !ctx.clientScope && <Link className="btn sm" href={`/${sl}/novy?building_id=${id}&_back=${base}?tab=ochrana`}>Přidat</Link>}</div>
        {l.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Zatím nic.</p> : <div className="table-wrap"><table className="table"><thead><tr>{cs.map((f) => <th key={f.k}>{f.l}</th>)}{df.status && <th>Stav</th>}</tr></thead><tbody>{l.slice(0, 8).map((r) => <tr key={r.id}>{cs.map((f) => <td key={f.k}>{f.k === df.name ? <Link className="rowlink" href={`/${sl}/${r.id}`}>{r[f.k]}</Link> : <Value f={f} row={r} link={false} />}</td>)}{df.status && <td><Badge tone={df.status.o.find((o) => o.v === r[df.status!.k])?.tone}>{df.status.o.find((o) => o.v === r[df.status!.k])?.l}</Badge></td>}</tr>)}</tbody></table></div>}</section>; })}</div>}

      {tab === 'pudorysy' && <div className="stack"><div className="row">{ctx.can('plans.write') && !ctx.clientScope && <Link className="btn primary" href={`/studio/pudorys?budova=${id}`}>Editor půdorysů</Link>}<Link className="btn" href={`/studio/3d?budova=${id}`}>3D model{n.models ? ` (${n.models} importů)` : ''}</Link><Link className="btn" href={`/studio/dvojce?budova=${id}`}>Digitální dvojče</Link><Link className="btn" href={`/pozarni-useky?budova=${id}`}>Požární úseky ({n.pu})</Link></div>{plans.length === 0 ? <section className="card"><Empty title="Nejdřív přidejte podlaží" action={<Link className="btn primary" href={`${base}?tab=podlazi`}>Přidat podlaží</Link>} /></section> : plans.map((p) => <section key={p.id} className="card"><div className="card-head"><h2>{p.name}</h2>{p.revision && <span className="badge">verze {p.revision}</span>}<span className="grow" />{p.data?.elements.length ? <><a className="btn sm" href={`/api/pudorys/${p.id}?format=svg`}>SVG</a><a className="btn sm" href={`/api/pudorys/${p.id}?format=pdf`}>PDF</a></> : null}{ctx.can('plans.write') && !ctx.clientScope && <Link className="btn sm" href={`/studio/pudorys?budova=${id}&podlazi=${p.id}`}>Upravit</Link>}</div>{p.data?.elements.length ? <PlanSvg els={p.data.elements} /> : <p className="small muted" style={{ margin: 0 }}>Podlaží zatím není zakreslené.</p>}</section>)}</div>}

      {tab === 'podlazi' && (
        <div className="stack">
          {floors.length === 0 && <section className="card"><Empty title="Budova zatím nemá evidovaná podlaží">Přidejte podlaží a v nich místnosti.</Empty></section>}
          {floors.map((f) => {
            const fr = rooms.filter((r) => r.floor_id === f.id);
            return (
              <section key={f.id} className="card">
                <div className="card-head"><h2>{f.name}</h2><span className="badge">úroveň {f.level}</span>
                  <span className="meta">{[f.height_m && `výška ${String(f.height_m).replace('.', ',')} m`, f.area_m2 && `${fmtNum(f.area_m2, 1)} m²`, `${fr.length} místností`].filter(Boolean).join(' · ')}</span>
                  {w && <ConfirmButton action={deleteFloorAction} fields={{ id: f.id, building: id }} className="btn ghost sm" label="Smazat" title={`Smazat ${f.name}?`} text={`Smaže se podlaží a ${fr.length} místností. Akci nelze vrátit.`} confirmLabel="Smazat" />}</div>
                {fr.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Žádné místnosti.</p> : (
                  <div className="table-wrap"><table className="table"><thead><tr><th>Kód</th><th>Název</th><th>Účel</th><th className="num">Plocha m²</th><th className="num">Kapacita</th>{w && <th />}</tr></thead>
                    <tbody>{fr.map((r) => <tr key={r.id}><td>{r.code || '—'}</td><td>{r.name}</td><td>{r.purpose || '—'}</td><td className="num">{fmtNum(r.area_m2, 2)}</td><td className="num">{fmtNum(r.capacity_persons)}</td>
                      {w && <td className="num"><ConfirmButton action={deleteRoomAction} fields={{ id: r.id, building: id }} className="btn ghost sm" label="Smazat" title="Smazat místnost?" text={`Místnost ${r.code || ''} ${r.name} bude smazána.`} confirmLabel="Smazat" /></td>}</tr>)}</tbody></table></div>
                )}
              </section>
            );
          })}
          {w && (
            <div className="grid g2">
              <section className="card"><h2 style={{ marginBottom: 12 }}>Nové podlaží</h2><FloorForm building={id} nextLevel={floors.length ? Math.max(...floors.map((f) => f.level)) + 1 : 1} /></section>
              {floors.length > 0 && <section className="card"><h2 style={{ marginBottom: 12 }}>Nová místnost</h2><RoomForm building={id} floors={floors.map((f) => ({ id: f.id, name: f.name }))} /></section>}
            </div>
          )}
        </div>
      )}

      {tab === 'dokumenty' && (
        <section className="card">
          <div className="card-head"><h2>Dokumenty budovy</h2>{ctx.can('documents.write') && <Link className="btn sm primary" href={`/dokumenty?nahrat=1&budova=${id}`}>Nahrát dokument</Link>}</div>
          {docs.length === 0 ? <Empty title="K budově zatím nejsou žádné dokumenty" /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Název</th><th>Kategorie</th><th>Stav</th><th>Platnost</th><th>Verze</th><th>Změněno</th></tr></thead>
              <tbody>{docs.map((x) => { const v = validity(x.valid_until); return <tr key={x.id}><td><Link className="rowlink" href={`/dokumenty/${x.id}`}>{x.title}</Link></td><td>{DOC_CATEGORIES[x.category] || 'Vlastní kategorie'}</td><td><Badge tone={DOC_STATUS[x.status].tone}>{DOC_STATUS[x.status].label}</Badge></td><td>{v ? <Badge tone={v.tone}>{v.label}</Badge> : '—'}</td><td>{x.current_version || '—'}</td><td className="small muted">{fmtDateTime(x.updated_at)}</td></tr>; })}</tbody></table></div>
          )}
        </section>
      )}

      {tab === 'simulace' && (
        <section className="card">
          <div className="card-head"><h2>Evakuační scénáře</h2>{ctx.can('simulations.run') && <Link className="btn sm primary" href={`/studio/evakuace?budova=${id}`}>Nový scénář</Link>}</div>
          <p className="notice warn small">Orientační agentní prototyp. Výsledky nenahrazují odborné posouzení ani certifikovaný evakuační software.</p>
          {sims.length === 0 ? <Empty title="Zatím žádné scénáře" /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Scénář</th><th className="num">Osob</th><th className="num">Čas evakuace</th><th>Uloženo</th></tr></thead>
              <tbody>{sims.map((s) => <tr key={s.id}><td><Link className="rowlink" href={`/studio/evakuace?scenar=${s.id}`}>{s.name}</Link></td><td className="num">{fmtNum(s.summary?.persons)}</td><td className="num">{s.summary?.rset_s != null ? `${Math.floor(s.summary.rset_s / 60)}:${String(Math.round(s.summary.rset_s % 60)).padStart(2, '0')}` : '—'}</td><td className="small muted">{fmtDateTime(s.updated_at)}</td></tr>)}</tbody></table></div>
          )}
        </section>
      )}

      {tab === 'historie' && <section className="card"><h2 style={{ marginBottom: 12 }}>Historie změn</h2><AuditList rows={audit} /></section>}
    </>
  );
}
