'use server';
import { revalidatePath } from 'next/cache';
import { dbErrorMessage } from '../db';
import { getOrgCtx, q } from '../org';
import { flash } from '../flash';
import { bySlug } from '../modules';
import { customFields, parseCustom, parseField, UUID } from '../entity';
import { storedFile } from '../upload';
import { removeObject } from '../storage';
import type { ActionResult, FormState } from './auth';

const rls = () => Object.assign(new Error('rls'), { code: '42501', message: 'row-level security' });
const S = (fd: FormData, k: string) => String(fd.get(k) ?? '');

/** Vytvoření / úprava záznamu libovolného modulu. Sloupce pocházejí z definice modulu, zápis hlídá RLS a triggery. */
export async function saveEntityAction(_: FormState, fd: FormData): Promise<FormState> {
  const def = bySlug(S(fd, '_slug')); if (!def) return { error: 'Neznámý modul.' };
  const id = S(fd, '_id'); if (id && !UUID.test(id)) return { error: 'Neplatný záznam.' };
  const vals: Record<string, unknown> = {}, errs: Record<string, string> = {};
  for (const f of def.fields) {
    if (f.noForm && !(f.t === 'ref' && !id && S(fd, f.k))) continue;
    if (!fd.has(f.k) && f.t !== 'bool') continue;
    if (f.t === 'bool' && !fd.has('_b_' + f.k)) continue;
    const r = parseField(f, S(fd, f.k)); if (r.e) errs[f.k] = r.e; else vals[f.k] = r.v;
  }
  if (!id) for (const f of def.fields) if (f.req && !(f.k in vals) && !errs[f.k]) errs[f.k] = 'Povinné pole';
  if (def.table === 'assets' && vals.code === null) delete vals.code;
  if (vals.ends_at && vals.starts_at && String(vals.ends_at) < String(vals.starts_at)) errs.ends_at = 'Konec musí být po začátku';
  let newId = id;
  try {
    await q(async (tx, ctx) => {
      const cf = await customFields(tx, ctx.org.id, def);
      if (cf.length) { const c = parseCustom(cf, (k) => S(fd, k)); Object.assign(errs, c.e); vals.custom = JSON.stringify(c.v); }
      if (Object.keys(errs).length) return;
      const ks = Object.keys(vals);
      if (id) {
        const cur = (await tx.query(`select updated_at from ${def.table} where id=$1`, [id])).rows[0];
        if (!cur) throw rls();
        if (S(fd, '_updated') && new Date(cur.updated_at).toISOString() !== S(fd, '_updated')) throw Object.assign(new Error(), { code: '22023', message: 'Záznam mezitím změnil někdo jiný. Načtěte stránku znovu.' });
        if (ks.length) { const r = await tx.query(`update ${def.table} set ${ks.map((k, i) => `${k}=$${i + 2}`).join(',')} where id=$1 returning id`, [id, ...ks.map((k) => vals[k])]); if (!r.rowCount) throw rls(); }
      } else {
        newId = (await tx.query(`insert into ${def.table}(organization_id${ks.map((k) => ',' + k).join('')}) values ($1${ks.map((_, i) => `,$${i + 2}`).join('')}) returning id`, [ctx.org.id, ...ks.map((k) => vals[k])])).rows[0].id;
      }
    }, { reason: S(fd, 'reason').trim() || undefined });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  if (Object.keys(errs).length) return { fieldErrors: errs, error: Object.keys(errs).length > 1 ? 'Zkontrolujte zvýrazněná pole.' : undefined };
  await flash(id ? 'Změny byly uloženy.' : 'Záznam byl vytvořen.');
  revalidatePath('/' + def.slug, 'layout');
  const back = S(fd, '_back');
  return { redirect: back.startsWith('/') && !back.startsWith('//') ? back : `/${def.slug}/${newId}` };
}

/** Změna stavu podle povolených přechodů (kontroluje databázový trigger). */
export async function setStatusAction(fd: FormData): Promise<ActionResult> {
  const def = bySlug(S(fd, 'slug')), id = S(fd, 'id'), to = S(fd, 'to');
  if (!def?.status || !UUID.test(id) || !def.status.o.some((o) => o.v === to)) return;
  try {
    const n = await q(async (tx) => (await tx.query(`update ${def.table} set ${def.status!.k}=$2 where id=$1`, [id, to])).rowCount, { reason: S(fd, 'reason').trim() || undefined });
    await flash(n ? `Stav: ${def.status.o.find((o) => o.v === to)!.l}` : 'K této akci nemáte oprávnění.');
  } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/${def.slug}`, 'layout');
}
/** Přesun karty v kanbanu – vrací chybu, aby ji klient mohl zobrazit a kartu vrátit. */
export async function moveCardAction(slug: string, id: string, to: string): Promise<{ error?: string }> {
  const def = bySlug(slug); if (!def?.status || !UUID.test(id) || !def.status.o.some((o) => o.v === to)) return { error: 'Neplatný požadavek' };
  try { const n = await q(async (tx) => (await tx.query(`update ${def.table} set ${def.status!.k}=$2 where id=$1`, [id, to])).rowCount); if (!n) return { error: 'K této akci nemáte oprávnění.' }; }
  catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/${slug}`, 'layout'); return {};
}
export async function deleteEntityAction(fd: FormData): Promise<ActionResult> {
  const def = bySlug(S(fd, 'slug')), id = S(fd, 'id'); if (!def || !UUID.test(id)) return;
  try {
    const r = await q(async (tx) => {
      const files = (await tx.query('select storage_key from attachments where entity=$1 and record_id=$2', [def.table, id])).rows.map((x) => x.storage_key as string);
      const n = (await tx.query(`delete from ${def.table} where id=$1`, [id])).rowCount || 0;
      if (n) { await tx.query('delete from attachments where entity=$1 and record_id=$2', [def.table, id]); }
      return { n, files };
    });
    if (r.n) { for (const f of r.files) await removeObject(f); await flash('Záznam byl smazán.'); revalidatePath(`/${def.slug}`, 'layout'); return { redirect: `/${def.slug}` }; }
    await flash('Záznam nelze smazat (chybí oprávnění).');
  } catch (e) { await flash((e as { code?: string }).code === '23503' ? 'Záznam nelze smazat, protože ho používají jiné záznamy.' : dbErrorMessage(e)); }
  revalidatePath(`/${def.slug}`, 'layout');
}
/** Hromadná úprava vybraných záznamů (jen pole označená bulk a stav). */
export async function bulkEntityAction(_: FormState, fd: FormData): Promise<FormState> {
  const def = bySlug(S(fd, '_slug')); if (!def) return { error: 'Neznámý modul.' };
  const ids = S(fd, 'ids').split(',').filter((x) => UUID.test(x)).slice(0, 2000); if (!ids.length) return { error: 'Nevybrali jste žádné záznamy.' };
  const vals: Record<string, unknown> = {}, errs: Record<string, string> = {};
  for (const f of def.fields.filter((x) => x.bulk)) { const raw = S(fd, 'b_' + f.k); if (!raw) continue; const r = parseField({ ...f, req: false }, raw); if (r.e) errs['b_' + f.k] = r.e; else vals[f.k] = r.v; }
  const st = S(fd, 'b__status'); if (st && def.status?.o.some((o) => o.v === st)) vals[def.status.k] = st;
  if (Object.keys(errs).length) return { fieldErrors: errs }; const ks = Object.keys(vals); if (!ks.length) return { error: 'Vyberte alespoň jednu změnu.' };
  try { const n = await q(async (tx) => (await tx.query(`update ${def.table} set ${ks.map((k, i) => `${k}=$${i + 2}`).join(',')} where id = any($1::uuid[])`, [ids, ...ks.map((k) => vals[k])])).rowCount, { reason: 'Hromadná úprava' });
    revalidatePath('/' + def.slug, 'layout'); return { ok: `Upraveno záznamů: ${n}.` };
  } catch (e) { return { error: dbErrorMessage(e) }; }
}

// ============ Komentáře a přílohy ============
export async function addCommentAction(_: FormState, fd: FormData): Promise<FormState> {
  const body = S(fd, 'body').trim(), entity = S(fd, 'entity'), id = S(fd, 'id'); if (!body) return { fieldErrors: { body: 'Napište zprávu' } }; if (body.length > 8000) return { fieldErrors: { body: 'Nejvýše 8000 znaků' } };
  if (!UUID.test(id) || !/^[a-z_0-9]+$/.test(entity)) return { error: 'Neplatný záznam.' };
  try { await q((tx, ctx) => tx.query('insert into comments(organization_id,entity,record_id,body,internal,created_by) values ($1,$2,$3,$4,$5,$6)', [ctx.org.id, entity, id, body, !ctx.clientScope && S(fd, 'visible') !== '1', ctx.user.id])); }
  catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(S(fd, 'path') || '/', 'page'); return { ok: 'Zpráva byla přidána.' };
}
export async function deleteCommentAction(fd: FormData): Promise<ActionResult> {
  try { await q((tx) => tx.query('delete from comments where id=$1', [S(fd, 'id')])); } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(S(fd, 'path') || '/', 'page');
}
export async function addAttachmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const entity = S(fd, 'entity'), id = S(fd, 'id'); if (!UUID.test(id) || !/^[a-z_0-9]+$/.test(entity)) return { error: 'Neplatný záznam.' };
  const ctx = await getOrgCtx(); const f = await storedFile(fd, ctx.org.id); if ('err' in f) return { fieldErrors: { file: f.err } };
  const kind = ['foto', 'soubor', 'podklad', 'dukaz', 'logo'].includes(S(fd, 'kind')) && S(fd, 'kind') !== 'soubor' ? S(fd, 'kind') : f.mime.startsWith('image/') ? 'foto' : 'soubor';
  try { await q((tx) => tx.query('insert into attachments(organization_id,entity,record_id,kind,caption,storage_key,file_name,mime_type,size_bytes,sha256,internal,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
    [ctx.org.id, entity, id, kind, S(fd, 'caption').trim().slice(0, 500) || null, f.key, f.name, f.mime, f.size, f.sha, !ctx.clientScope && S(fd, 'internal') === '1', ctx.user.id])); }
  catch (e) { await removeObject(f.key); return { error: dbErrorMessage(e) }; }
  revalidatePath(S(fd, 'path') || '/', 'page'); return { ok: 'Soubor byl přidán.' };
}
export async function deleteAttachmentAction(fd: FormData): Promise<ActionResult> {
  try { const r = await q(async (tx) => (await tx.query('delete from attachments where id=$1 returning storage_key', [S(fd, 'id')])).rows[0]); if (r) await removeObject(r.storage_key); await flash(r ? 'Soubor byl smazán.' : 'K této akci nemáte oprávnění.'); }
  catch (e) { await flash((e as { code?: string }).code === '23503' ? 'Soubor používá 3D model, nejdřív smažte model.' : dbErrorMessage(e)); }
  revalidatePath(S(fd, 'path') || '/', 'page');
}
