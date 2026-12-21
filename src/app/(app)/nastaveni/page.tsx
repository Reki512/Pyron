import { q } from '@/lib/org';
import { OrgForm } from '@/components/settings-forms';
import { fmtDate } from '@/lib/format';

export const metadata = { title: 'Nastavení' };

export default async function Page() {
  const d = await q(async (tx, ctx) => ({ o: (await tx.query('select * from organizations where id=$1', [ctx.org.id])).rows[0], ctx }));
  return (
    <div className="grid g3">
      <section className="card span2"><h2 style={{ marginBottom: 14 }}>Údaje organizace</h2><OrgForm o={d.o} disabled={!d.ctx.can('org.manage')} />{!d.ctx.can('org.manage') && <p className="small muted">Údaje může měnit jen role s oprávněním Správa organizace.</p>}</section>
      <section className="card">
        <h2 style={{ marginBottom: 12 }}>Váš účet</h2>
        <dl className="kv" style={{ gridTemplateColumns: '90px 1fr' }}><dt>Jméno</dt><dd>{d.ctx.user.name || '—'}</dd><dt>E-mail</dt><dd>{d.ctx.user.email}</dd><dt>Role</dt><dd>{d.ctx.role.name}</dd>
          {d.ctx.clientScope && <><dt>Přístup</dt><dd>omezen na jednoho klienta</dd></>}<dt>Založeno</dt><dd>{fmtDate(d.o.created_at)}</dd></dl>
        <p className="small dim">Jazyk: čeština · Časové pásmo: Europe/Prague · Jednotky: metrické (SI). Další nastavení přibudou v pozdějších fázích.</p>
      </section>
    </div>
  );
}
