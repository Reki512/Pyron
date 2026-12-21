'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '../auth';
import { dbErrorMessage, withUser } from '../db';
import { ORG_COOKIE, q } from '../org';
import { flash } from '../flash';
import type { FormState } from './auth';

const fe = (e: z.ZodError) => ({ fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) });
const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const ico = z.string().trim().transform((v) => v.replace(/\s/g, '') || null).refine((v) => v === null || /^[0-9]{6,10}$/.test(v), 'IČO má 6–10 číslic');

const orgSchema = z.object({ name: z.string().trim().min(1, 'Zadejte název').max(200), ico, address: opt(500) });

export async function createOrgAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const p = orgSchema.safeParse({ name: fd.get('name'), ico: fd.get('ico') ?? '', address: fd.get('address') ?? '' });
  if (!p.success) return fe(p.error);
  let id: string;
  try {
    id = await withUser(user.id, async (tx) => {
      const r = await tx.query('select create_organization($1,$2) id', [p.data.name, p.data.ico]);
      if (p.data.address) await tx.query('update organizations set address=$2 where id=$1', [r.rows[0].id, p.data.address]);
      return r.rows[0].id as string;
    });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  (await cookies()).set(ORG_COOKIE, id, { path: '/', sameSite: 'lax', httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  await flash('Organizace byla vytvořena.');
  return { redirect: '/prehled' };
}


export async function updateOrgAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = orgSchema.safeParse({ name: fd.get('name'), ico: fd.get('ico') ?? '', address: fd.get('address') ?? '' });
  if (!p.success) return fe(p.error);
  try {
    const n = await q(async (tx, ctx) => (await tx.query('update organizations set name=$2, ico=$3, address=$4 where id=$1', [ctx.org.id, p.data.name, p.data.ico, p.data.address])).rowCount);
    if (!n) return { error: 'K úpravě organizace nemáte oprávnění.' };
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath('/', 'layout');
  return { ok: 'Údaje organizace byly uloženy.' };
}

const memberSchema = z.object({ email: z.email('Zadejte platný e-mail'), role: z.uuid('Vyberte roli'), client: z.string().transform((v) => v || null) });
export async function addMemberAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = memberSchema.safeParse({ email: fd.get('email'), role: fd.get('role'), client: fd.get('client') ?? '' });
  if (!p.success) return fe(p.error);
  try {
    await q((tx, ctx) => tx.query('select add_member_by_email($1,$2,$3,$4)', [ctx.org.id, p.data.email, p.data.role, p.data.client]));
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath('/nastaveni/uzivatele');
  return { ok: 'Uživatel byl přidán do organizace.' };
}

export async function updateMemberAction(fd: FormData) {
  const user = String(fd.get('user')), role = String(fd.get('role')), client = String(fd.get('client') || '') || null;
  try {
    await q((tx, ctx) => tx.query('select add_member_by_email($1,(select email from org_members($1) where user_id=$2),$3,$4)', [ctx.org.id, user, role, client]));
    await flash('Role uživatele byla změněna.');
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath('/nastaveni/uzivatele');
}

export async function removeMemberAction(fd: FormData) {
  const user = String(fd.get('user'));
  try {
    const n = await q(async (tx, ctx) => (await tx.query('delete from organization_members where organization_id=$1 and user_id=$2', [ctx.org.id, user])).rowCount);
    await flash(n ? 'Uživatel byl odebrán z organizace.' : 'Uživatele nelze odebrat (chybí oprávnění nebo jde o vás).');
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath('/nastaveni/uzivatele');
}

const roleSchema = z.object({ name: z.string().trim().min(1, 'Zadejte název').max(80), description: opt(300), base: z.string() });
export async function createRoleAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = roleSchema.safeParse({ name: fd.get('name'), description: fd.get('description') ?? '', base: fd.get('base') ?? '' });
  if (!p.success) return fe(p.error);
  const key = 'custom_' + Math.random().toString(36).slice(2, 10);
  try {
    await q(async (tx, ctx) => {
      const r = await tx.query('insert into roles(organization_id,key,name,description) values ($1,$2,$3,$4) returning id', [ctx.org.id, key, p.data.name, p.data.description]);
      if (p.data.base) await tx.query('insert into role_permissions(role_id,permission_key) select $1, permission_key from role_permissions where role_id=$2', [r.rows[0].id, p.data.base]);
    });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath('/nastaveni/role');
  return { ok: 'Role byla vytvořena.' };
}

export async function toggleRolePermAction(fd: FormData) {
  const role = String(fd.get('role')), perm = String(fd.get('perm')), on = fd.get('on') === '1';
  try {
    await q((tx) => on
      ? tx.query('insert into role_permissions(role_id,permission_key) values ($1,$2) on conflict do nothing', [role, perm])
      : tx.query('delete from role_permissions where role_id=$1 and permission_key=$2', [role, perm]));
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath('/nastaveni/role');
}

export async function deleteRoleAction(fd: FormData) {
  try {
    const n = await q(async (tx) => (await tx.query('delete from roles where id=$1 and not is_system', [String(fd.get('role'))])).rowCount);
    await flash(n ? 'Role byla smazána.' : 'Roli nelze smazat.');
  } catch (e) {
    await flash((e as { code?: string }).code === '23503' ? 'Roli nelze smazat, je přidělena uživatelům.' : dbErrorMessage(e));
  }
  revalidatePath('/nastaveni/role');
}
