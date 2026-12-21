import Link from 'next/link';
import { q } from '@/lib/org';
import { PageHead, Empty, Badge } from '@/components/page';
import { AuditList } from '@/components/audit-list';
import { DOC_CATEGORIES, fmtDate, fmtNum } from '@/lib/format';

export const metadata = { title: 'Dashboard' };

function MonthBars({ data }: { data: { m: string; n: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.n)), W = 600, H = 150, bw = W / data.length;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Počet nahraných dokumentů po měsících">
      {data.map((d, i) => {
        const h = (d.n / max) * (H - 18);
        return (
          <g key={d.m}>
            <rect x={i * bw + bw * 0.18} y={H - h} width={bw * 0.64} height={Math.max(h, d.n ? 2 : 0)} rx={4} fill="var(--accent)"><title>{`${d.m}: ${d.n}`}</title></rect>
            {d.n > 0 && <text x={i * bw + bw / 2} y={H - h - 5} textAnchor="middle">{d.n}</text>}
            <text x={i * bw + bw / 2} y={H + 16} textAnchor="middle">{d.m.slice(5)}/{d.m.slice(2, 4)}</text>
          </g>
        );
      })}
      <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line-2)" />
    </svg>
  );
}

function Bars({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return <div className="bars">{rows.map((r) => <div key={r.label} className="bar-row"><span className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span><i style={{ width: `${(r.n / max) * 100}%` }} /><b className="small">{r.n}</b></div>)}</div>;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ klient?: string; obdobi?: string }> }) {
  const sp = await searchParams;
  const client = sp.klient && /^[0-9a-f-]{36}$/.test(sp.klient) ? sp.klient : '';
  const months = sp.obdobi === '6' ? 6 : sp.obdobi === '24' ? 24 : 12;
  const d = await q(async (tx, ctx) => {
    const o = ctx.org.id, cf = `($2='' or client_id::text=$2)`;
    const one = async (sql: string) => (await tx.query(sql, [o, client])).rows[0].n as number;
    const k = {
      buildings: await one(`select count(*)::int n from buildings where organization_id=$1 and archived_at is null and ${cf}`),
      clients: await one(`select count(*)::int n from clients where organization_id=$1 and archived_at is null and ($2='' or id::text=$2)`),
      floors: await one(`select count(*)::int n from floors f join buildings b on b.id=f.building_id where f.organization_id=$1 and b.archived_at is null and ($2='' or b.client_id::text=$2)`),
      rooms: await one(`select count(*)::int n from rooms r join floors f on f.id=r.floor_id join buildings b on b.id=f.building_id where r.organization_id=$1 and b.archived_at is null and ($2='' or b.client_id::text=$2)`),
      docs: await one(`select count(*)::int n from documents where organization_id=$1 and deleted_at is null and ${cf}`),
      pending: await one(`select count(*)::int n from documents where organization_id=$1 and deleted_at is null and status='ke_schvaleni' and ${cf}`),
      expired: await one(`select count(*)::int n from documents where organization_id=$1 and deleted_at is null and valid_until < current_date and ${cf}`),
      expiring: await one(`select count(*)::int n from documents where organization_id=$1 and deleted_at is null and valid_until between current_date and current_date + 30 and ${cf}`),
      sims: await one(`select count(*)::int n from evacuation_scenarios e join buildings b on b.id=e.building_id where e.organization_id=$1 and ($2='' or b.client_id::text=$2)`),
    };
    const perMonth = (await tx.query(`select to_char(m,'YYYY-MM') m, coalesce(x.n,0)::int n from generate_series(date_trunc('month', now()) - make_interval(months => $3 - 1), date_trunc('month', now()), interval '1 month') m
        left join (select date_trunc('month', created_at) mm, count(*) n from documents where organization_id=$1 and deleted_at is null and ($2='' or client_id::text=$2) group by 1) x on x.mm = m order by m`, [o, client, months])).rows;
    const byCat = (await tx.query(`select category, count(*)::int n from documents where organization_id=$1 and deleted_at is null and ${cf} group by 1 order by 2 desc limit 8`, [o, client])).rows;
    const byType = (await tx.query(`select coalesce(building_type,'Neuvedeno') t, count(*)::int n from buildings where organization_id=$1 and archived_at is null and ${cf} group by 1 order by 2 desc limit 8`, [o, client])).rows;
    const deadlines = (await tx.query(`select d.id, d.title, d.valid_until, b.name building from documents d left join buildings b on b.id=d.building_id
        where d.organization_id=$1 and d.deleted_at is null and d.valid_until is not null and d.valid_until <= current_date + 90 and ($2='' or d.client_id::text=$2) order by d.valid_until limit 8`, [o, client])).rows;
    const gps = (await tx.query(`select id, name, gps_lat, gps_lng from buildings where organization_id=$1 and archived_at is null and gps_lat is not null and ${cf} order by name limit 8`, [o, client])).rows;
    const activity = ctx.can('audit.read') ? (await tx.query(`select a.*, p.full_name, p.email from audit_logs a left join profiles p on p.id=a.actor_id where a.organization_id=$1
        and a.table_name in ('buildings','clients','documents','floors','rooms','sites','evacuation_scenarios','document_versions') order by a.id desc limit 10`, [o])).rows : [];
    const clients = (await tx.query('select id, name from clients where organization_id=$1 and archived_at is null order by name', [o])).rows;
    return { k, perMonth, byCat, byType, deadlines, gps, activity, clients, ctx };
  });
  const { k, ctx } = d;
  const empty = k.buildings === 0 && k.clients === 0 && k.docs === 0;
  return (
    <>
      <PageHead title="Dashboard" sub={ctx.org.name}>
        <form className="row" style={{ gap: 8 }}>
          <select className="input" name="klient" defaultValue={client} aria-label="Klient" style={{ height: 36, width: 'auto' }}><option value="">Všichni klienti</option>{d.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="input" name="obdobi" defaultValue={String(months)} aria-label="Období" style={{ height: 36, width: 'auto' }}><option value="6">6 měsíců</option><option value="12">12 měsíců</option><option value="24">24 měsíců</option></select>
          <button className="btn sm" type="submit">Použít</button>
        </form>
      </PageHead>

      {empty && (
        <section className="card" style={{ marginBottom: 16 }}>
          <h2>Začněte s PYRONem</h2>
          <p className="muted">Organizace je zatím prázdná. Doporučený postup:</p>
          <ol style={{ lineHeight: 2, margin: 0 }}>
            <li><Link href="/klienti?novy=1">Založte klienta</Link> a v něm areál</li>
            <li><Link href="/objekty/novy">Přidejte budovu</Link>, podlaží a místnosti</li>
            <li><Link href="/dokumenty?nahrat=1">Nahrajte dokumentaci</Link> (PBŘ, revize, certifikáty)</li>
            <li>V <Link href="/nastaveni/uzivatele">Nastavení</Link> přizvěte kolegy a přidělte jim role</li>
          </ol>
        </section>
      )}

      <div className="grid g4">
        <Link href="/objekty" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><small>Spravované budovy</small><b>{fmtNum(k.buildings)}</b><span className="hint">{k.floors} podlaží · {k.rooms} místností</span></Link>
        <Link href="/klienti" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><small>Klienti</small><b>{fmtNum(k.clients)}</b><span className="hint">aktivní</span></Link>
        <Link href="/dokumenty" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><small>Dokumenty</small><b>{fmtNum(k.docs)}</b><span className="hint">{k.pending} ke schválení</span></Link>
        <Link href="/dokumenty?platnost=prosla" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}><small>Prošlá platnost</small><b style={{ color: k.expired ? 'var(--bad)' : undefined }}>{fmtNum(k.expired)}</b><span className="hint">{k.expiring} končí do 30 dnů</span></Link>
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <section className="card span2">
          <div className="card-head"><h2>Nahrané dokumenty</h2><span className="meta">posledních {months} měsíců</span></div>
          <MonthBars data={d.perMonth} />
        </section>
        <section className="card">
          <div className="card-head"><h2>Lhůty dokumentů</h2><span className="meta">90 dnů</span></div>
          {d.deadlines.length === 0 ? <p className="small muted">Žádný dokument nekončí v příštích 90 dnech.</p> : (
            <ul className="timeline">{d.deadlines.map((x) => { const past = new Date(x.valid_until) < new Date(); return (
              <li key={x.id}><span className="dot" style={{ color: past ? 'var(--bad)' : 'var(--warn)' }} /><span><Link href={`/dokumenty/${x.id}`}>{x.title}</Link><br /><span className="small muted">{x.building || 'bez budovy'}</span></span><Badge tone={past ? 'bad' : 'warn'}>{fmtDate(x.valid_until)}</Badge></li>); })}</ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h2>Dokumenty podle kategorie</h2></div>
          {d.byCat.length ? <Bars rows={d.byCat.map((r) => ({ label: DOC_CATEGORIES[r.category], n: r.n }))} /> : <p className="small muted">Bez dat.</p>}
        </section>
        <section className="card">
          <div className="card-head"><h2>Budovy podle typu</h2></div>
          {d.byType.length ? <Bars rows={d.byType.map((r) => ({ label: r.t, n: r.n }))} /> : <p className="small muted">Bez dat.</p>}
        </section>
        <section className="card">
          <div className="card-head"><h2>Objekty s polohou</h2><span className="meta">{d.gps.length}</span></div>
          {d.gps.length === 0 ? <p className="small muted">U budov zatím nejsou GPS souřadnice. Mapa portfolia přibude s mapovou integrací.</p> : (
            <ul className="timeline">{d.gps.map((g) => <li key={g.id}><span className="dot" /><Link href={`/objekty/${g.id}`}>{g.name}</Link><a className="small" href={`https://www.openstreetmap.org/?mlat=${g.gps_lat}&mlon=${g.gps_lng}#map=17/${g.gps_lat}/${g.gps_lng}`} target="_blank" rel="noopener noreferrer">mapa</a></li>)}</ul>
          )}
        </section>
        {ctx.can('audit.read') && (
          <section className="card span2">
            <div className="card-head"><h2>Poslední aktivity</h2><Link className="meta" href="/nastaveni/audit">Celá historie</Link></div>
            {d.activity.length ? <AuditList rows={d.activity} /> : <Empty title="Zatím žádná aktivita" />}
          </section>
        )}
        <section className="card">
          <div className="card-head"><h2>Simulace</h2></div>
          <div className="stat"><b>{k.sims}</b><span className="hint">evakuačních scénářů (orientační prototyp)</span></div>
          <p className="small muted">Moduly zařízení, kontrol, revizí, závad, rizik a školení přibudou ve Fázi 2. Jejich ukazatele se zde objeví až s reálnými daty.</p>
        </section>
      </div>
    </>
  );
}
