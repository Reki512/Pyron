import { redirect } from 'next/navigation';
import { getOrgCtx, q } from '@/lib/org';
import { NewRoleForm } from '@/components/settings-forms';
import { ConfirmButton } from '@/components/confirm';
import { deleteRoleAction, toggleRolePermAction } from '@/lib/actions/org';

export const metadata = { title: 'Role a oprávnění' };

export default async function Page() {
  if ((await getOrgCtx()).clientScope) redirect('/nastaveni/profil');
  const d = await q(async (tx, ctx) => ({
    roles: (await tx.query("select id, key, name, description, is_system, organization_id from roles where (organization_id is null or organization_id=$1) and key<>'super_admin' order by is_system desc, sort, name", [ctx.org.id])).rows,
    perms: (await tx.query('select key, module, label from permissions order by module, key')).rows,
    rp: (await tx.query('select role_id, permission_key from role_permissions')).rows,
    ctx,
  }));
  const has = new Set(d.rp.map((r) => r.role_id + '|' + r.permission_key));
  const manage = d.ctx.can('roles.manage');
  const modules = Array.from(new Set(d.perms.map((p) => p.module)));
  return (
    <div className="stack">
      <p className="notice small" style={{ margin: 0 }}>Oprávnění se kontrolují na serveru i v databázi (Row Level Security), ne jen skrytím tlačítek. Systémové role nelze upravit; vytvořte vlastní roli a upravte její oprávnění.</p>
      {manage && <section className="card"><h2 style={{ marginBottom: 14 }}>Nová role</h2><NewRoleForm roles={d.roles} /></section>}
      <section className="card">
        <h2 style={{ marginBottom: 12 }}>Matice oprávnění</h2>
        <div className="table-wrap"><table className="table" style={{ fontSize: 12.5 }}>
          <thead><tr><th>Oprávnění</th>{d.roles.map((r) => <th key={r.id} style={{ textAlign: 'center', whiteSpace: 'normal', minWidth: 84 }} title={r.description || ''}>{r.name}{!r.is_system && <div className="dim" style={{ fontWeight: 400 }}>vlastní</div>}</th>)}</tr></thead>
          <tbody>
            {modules.map((m) => [
              <tr key={m}><td colSpan={d.roles.length + 1} style={{ background: 'var(--surface-2)', fontWeight: 600, textTransform: 'capitalize' }}>{m}</td></tr>,
              ...d.perms.filter((p) => p.module === m).map((p) => (
                <tr key={p.key}><td>{p.label}<div className="dim small">{p.key}</div></td>
                  {d.roles.map((r) => { const on = has.has(r.id + '|' + p.key); const editable = manage && !r.is_system;
                    return <td key={r.id} style={{ textAlign: 'center' }}>{editable ? (
                      <form action={toggleRolePermAction}><input type="hidden" name="role" value={r.id} /><input type="hidden" name="perm" value={p.key} /><input type="hidden" name="on" value={on ? '0' : '1'} />
                        <button type="submit" className={'btn icon sm ' + (on ? 'primary' : '')} aria-pressed={on} aria-label={`${on ? 'Odebrat' : 'Přidat'} ${p.label} roli ${r.name}`}>{on ? '✓' : ''}</button></form>
                    ) : on ? <span aria-label="ano" style={{ color: 'var(--accent)', fontWeight: 700 }}>✓</span> : <span className="dim" aria-label="ne">·</span>}</td>; })}
                </tr>)),
            ])}
          </tbody>
        </table></div>
        {manage && d.roles.some((r) => !r.is_system) && (
          <div className="row" style={{ marginTop: 14 }}>{d.roles.filter((r) => !r.is_system).map((r) => <ConfirmButton key={r.id} action={deleteRoleAction} fields={{ role: r.id }} label={`Smazat roli ${r.name}`} title="Smazat roli?" text="Roli lze smazat, jen pokud není přidělena žádnému uživateli." confirmLabel="Smazat" className="btn ghost sm" />)}</div>
        )}
      </section>
    </div>
  );
}
