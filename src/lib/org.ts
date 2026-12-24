import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { requireUser, type SessionUser } from './auth';
import { withUser } from './db';

export const ORG_COOKIE = 'pyron_org';

export type OrgCtx = {
  user: SessionUser;
  org: { id: string; name: string };
  orgs: { id: string; name: string }[];
  role: { key: string; name: string };
  clientScope: string | null;
  perms: Set<string>;
  can: (p: string) => boolean;
};

/** Aktivní organizace uživatele + jeho oprávnění. Oprávnění slouží jen pro UI – vynucuje je RLS. */
export const getOrgCtx = cache(async (): Promise<OrgCtx> => {
  const user = await requireUser();
  const wanted = (await cookies()).get(ORG_COOKIE)?.value;
  const data = await withUser(user.id, async (tx) => {
    // Organizace i oprávnění jedním dotazem (méně cest k databázi)
    const orgs = (await tx.query(
      `select o.id, o.name, r.key role_key, r.name role_name, m.client_id,
              (select coalesce(array_agg(rp.permission_key), '{}') from role_permissions rp where rp.role_id = m.role_id and plan_allows(o.id, rp.permission_key)) perms
       from organization_members m join organizations o on o.id=m.organization_id join roles r on r.id=m.role_id
       where m.user_id = auth.uid() order by o.name`)).rows;
    const cur = orgs.find((o) => o.id === wanted) || orgs[0];
    const perms: string[] = cur ? cur.perms : [];
    return { orgs, cur, perms };
  });
  if (!data.cur) redirect('/zalozit-organizaci');
  const perms = new Set(data.perms);
  return {
    user,
    org: { id: data.cur.id, name: data.cur.name },
    orgs: data.orgs.map((o) => ({ id: o.id, name: o.name })),
    role: { key: data.cur.role_key, name: data.cur.role_name },
    clientScope: data.cur.client_id,
    perms,
    can: (p: string) => perms.has(p),
  };
});

/** Spustí dotaz v kontextu aktivní organizace a uživatele (RLS). */
export async function q<T>(fn: (tx: import('./db').Tx, ctx: OrgCtx) => Promise<T>, opts?: { reason?: string }) {
  const ctx = await getOrgCtx();
  return withUser(ctx.user.id, (tx) => fn(tx, ctx), opts);
}
