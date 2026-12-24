import { redirect } from 'next/navigation';
import { getOrgCtx, q } from '@/lib/org';
import { AddMemberForm } from '@/components/settings-forms';
import { ConfirmButton } from '@/components/confirm';
import { removeMemberAction, updateMemberAction } from '@/lib/actions/org';
import { fmtDate } from '@/lib/format';

export const metadata = { title: 'Uživatelé' };

export default async function Page() {
  if ((await getOrgCtx()).clientScope) redirect('/nastaveni/profil');
  const d = await q(async (tx, ctx) => ({
    members: (await tx.query('select * from org_members($1)', [ctx.org.id])).rows,
    roles: (await tx.query("select id, name, key from roles where (organization_id is null or organization_id=$1) and key<>'super_admin' order by is_system desc, sort, name", [ctx.org.id])).rows,
    clients: (await tx.query('select id, name from clients where organization_id=$1 and archived_at is null order by name', [ctx.org.id])).rows,
    ctx,
  }));
  const manage = d.ctx.can('members.manage');
  const cname = (id: string | null) => d.clients.find((c) => c.id === id)?.name;
  return (
    <div className="stack">
      {manage && <section className="card"><h2 style={{ marginBottom: 14 }}>Přidat uživatele</h2><AddMemberForm roles={d.roles} clients={d.clients} />
        <p className="small dim" style={{ marginBottom: 0 }}>Kolega nebo klient se nejdřív zaregistruje na úvodní stránce. Pak ho sem přidáte podle e-mailu.</p></section>}
      <section className="card">
        <div className="card-head"><h2>Členové organizace</h2><span className="meta">{d.members.length}</span></div>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Uživatel</th><th>Role</th><th>Přístup</th><th>Členem od</th>{manage && <th />}</tr></thead>
          <tbody>{d.members.map((m) => (
            <tr key={m.user_id}>
              <td><b>{m.full_name || m.email}</b><div className="small muted">{m.email}</div></td>
              <td>{manage && m.user_id !== d.ctx.user.id ? (
                <form action={updateMemberAction} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <input type="hidden" name="user" value={m.user_id} /><input type="hidden" name="client" value={m.client_id || ''} />
                  <select className="input" name="role" defaultValue={m.role_id} style={{ height: 32, width: 'auto' }} aria-label={`Role uživatele ${m.email}`}>{d.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
                  <button className="btn sm" type="submit">Změnit</button>
                </form>) : m.role_name}</td>
              <td className="small">{m.client_id ? `jen klient ${cname(m.client_id) || ''}` : 'celá organizace'}</td>
              <td className="small muted">{fmtDate(m.created_at)}</td>
              {manage && <td className="num">{m.user_id !== d.ctx.user.id && <ConfirmButton action={removeMemberAction} fields={{ user: m.user_id }} label="Odebrat" title="Odebrat uživatele?" text={`${m.email} ztratí přístup k datům organizace.`} confirmLabel="Odebrat" className="btn ghost sm" />}</td>}
            </tr>))}</tbody>
        </table></div>
      </section>
    </div>
  );
}
