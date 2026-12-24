'use server';
import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import { NOTIF } from '../notif';
import { UUID } from '../entity';
import type { ActionResult, FormState } from './auth';
import { changePassword, signOutOthers } from '../auth';
export async function openNotificationAction(fd: FormData) { const id = String(fd.get('id')); let href = '/oznameni'; if (UUID.test(id)) { const r = await q(async (tx) => (await tx.query('update notifications set read_at=coalesce(read_at,now()) where id=$1 returning href', [id])).rows[0]); if (r?.href?.startsWith('/') && !r.href.startsWith('//')) href = r.href; } revalidatePath('/', 'layout'); redirect(href); }
export async function readAllAction() { await q((tx, c) => tx.query('update notifications set read_at=now() where organization_id=$1 and user_id=$2 and read_at is null', [c.org.id, c.user.id])); revalidatePath('/', 'layout'); }
export async function clearReadAction() { await q((tx, c) => tx.query('delete from notifications where organization_id=$1 and user_id=$2 and read_at is not null', [c.org.id, c.user.id])); revalidatePath('/', 'layout'); }
export async function savePrefsAction(_: FormState, fd: FormData): Promise<FormState> { try { await q(async (tx, c) => { for (const [k] of NOTIF) await tx.query('insert into notification_prefs(user_id,kind,in_app,email) values ($1,$2,$3,$4) on conflict (user_id,kind) do update set in_app=excluded.in_app, email=excluded.email', [c.user.id, k, fd.get('a_' + k) === '1', fd.get('e_' + k) === '1']); }); } catch (e) { return { error: dbErrorMessage(e) }; } revalidatePath('/nastaveni/profil'); return { ok: 'Nastavení oznámení bylo uloženo.' }; }
export async function saveProfileAction(_: FormState, fd: FormData): Promise<FormState> { const n = String(fd.get('full_name') || '').trim(), p = String(fd.get('phone') || '').trim(); if (n.length < 2 || n.length > 200) return { fieldErrors: { full_name: 'Zadejte jméno' } }; if (p.length > 40) return { fieldErrors: { phone: 'Nejvýše 40 znaků' } }; try { await q((tx, c) => tx.query('update profiles set full_name=$2, phone=$3 where id=$1', [c.user.id, n, p || null])); } catch (e) { return { error: dbErrorMessage(e) }; } revalidatePath('/', 'layout'); return { ok: 'Profil byl uložen.' }; }
export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> { const a = String(fd.get('current') || ''), b = String(fd.get('password') || ''), c = String(fd.get('again') || ''); if (b.length < 10) return { fieldErrors: { password: 'Heslo musí mít alespoň 10 znaků' } }; if (b !== c) return { fieldErrors: { again: 'Hesla se neshodují' } }; const e = await changePassword(a, b); return e ? { error: e } : { ok: 'Heslo bylo změněno.' }; }
export async function signOutOthersAction(): Promise<ActionResult> { const e = await signOutOthers(); await flash(e || 'Ostatní zařízení byla odhlášena.'); revalidatePath('/nastaveni/profil'); }
/** Vytvoří odkaz na osobní kalendář (iCalendar). Token se zobrazí jen jednou, v databázi je jeho otisk. */
export async function calendarTokenAction(_: FormState): Promise<FormState & { token?: string } | undefined> { const t = crypto.randomBytes(24).toString('base64url'); try { await q((tx, c) => tx.query('insert into calendar_tokens(user_id,organization_id,token_hash) values ($1,$2,$3) on conflict (user_id,organization_id) do update set token_hash=excluded.token_hash, created_at=now(), last_used_at=null', [c.user.id, c.org.id, crypto.createHash('sha256').update(t).digest('hex')])); } catch (e) { return { error: dbErrorMessage(e) }; } revalidatePath('/nastaveni/profil'); return { ok: 'Odkaz byl vytvořen.', token: t }; }
export async function revokeCalendarAction(): Promise<ActionResult> { await q((tx, c) => tx.query('delete from calendar_tokens where user_id=$1 and organization_id=$2', [c.user.id, c.org.id])); await flash('Odkaz na kalendář přestal platit.'); revalidatePath('/nastaveni/profil'); }
