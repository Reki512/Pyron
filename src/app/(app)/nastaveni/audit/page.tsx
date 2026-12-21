import { q } from '@/lib/org';
import { AuditList } from '@/components/audit-list';
import { Empty } from '@/components/page';

export const metadata = { title: 'Auditní historie' };
const T = { '': 'Vše', buildings: 'Budovy', clients: 'Klienti', documents: 'Dokumenty', organization_members: 'Členství', roles: 'Role', evacuation_scenarios: 'Simulace' } as Record<string, string>;

export default async function Page({ searchParams }: { searchParams: Promise<{ tabulka?: string }> }) {
  const t = (await searchParams).tabulka || '';
  const d = await q(async (tx, ctx) => ({
    ok: ctx.can('audit.read'),
    rows: ctx.can('audit.read') ? (await tx.query(`select a.*, p.full_name, p.email from audit_logs a left join profiles p on p.id=a.actor_id where a.organization_id=$1 and ($2='' or a.table_name=$2) order by a.id desc limit 300`, [ctx.org.id, T[t] !== undefined ? t : ''])).rows : [],
  }));
  if (!d.ok) return <section className="card"><Empty title="K auditní historii nemáte oprávnění" /></section>;
  return (
    <section className="card">
      <form className="filters"><select className="input" name="tabulka" defaultValue={t} aria-label="Typ záznamu">{Object.entries(T).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn sm">Filtrovat</button><span className="small muted">Posledních 300 záznamů · autor, čas, důvod, původní a nová hodnota</span></form>
      <AuditList rows={d.rows} />
    </section>
  );
}
