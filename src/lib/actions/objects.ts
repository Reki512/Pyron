'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { SAMPLE_CLIENT, SAMPLE_NAME, SAMPLE_SITE, sampleHouse } from '../sample-house';
import { dbErrorMessage } from '../db';
import { q } from '../org';
import { flash } from '../flash';
import type { ActionResult, FormState } from './auth';

const fe = (e: z.ZodError) => ({ fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) });
const s = (max: number) => z.string().trim().max(max, `Nejvýše ${max} znaků`).transform((v) => v || null);
const req = (max: number, msg = 'Povinné pole') => z.string().trim().min(1, msg).max(max, `Nejvýše ${max} znaků`);
const num = (min: number, max: number, int = false) => z.string().trim().transform((v, c) => {
  if (!v) return null;
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) { c.addIssue({ code: 'custom', message: `Zadejte ${int ? 'celé ' : ''}číslo ${min}–${max}` }); return z.NEVER; }
  return n;
});
const ico = z.string().trim().transform((v) => v.replace(/\s/g, '') || null).refine((v) => v === null || /^[0-9]{6,10}$/.test(v), 'IČO má 6–10 číslic');
const email = z.string().trim().transform((v) => v || null).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Neplatný e-mail');
const uuid = z.uuid('Neplatný výběr');
const read = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? '')]));

// ============ Klienti ============
const clientSchema = z.object({ name: req(200), ico, dic: s(20), address: s(500), email, phone: s(40), note: s(4000) });
export async function saveClientAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = clientSchema.safeParse(read(fd, ['name', 'ico', 'dic', 'address', 'email', 'phone', 'note']));
  if (!p.success) return fe(p.error);
  const id = String(fd.get('id') || '');
  let newId = id;
  try {
    const d = p.data;
    newId = await q(async (tx, ctx) => {
      if (id) {
        const r = await tx.query('update clients set name=$2,ico=$3,dic=$4,address=$5,email=$6,phone=$7,note=$8 where id=$1 returning id', [id, d.name, d.ico, d.dic, d.address, d.email, d.phone, d.note]);
        if (!r.rowCount) throw Object.assign(new Error('rls'), { code: '42501', message: 'row-level security' });
        return id;
      }
      return (await tx.query('insert into clients(organization_id,name,ico,dic,address,email,phone,note) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id', [ctx.org.id, d.name, d.ico, d.dic, d.address, d.email, d.phone, d.note])).rows[0].id;
    });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  await flash(id ? 'Klient byl uložen.' : 'Klient byl vytvořen.');
  revalidatePath('/klienti');
  return { redirect: `/klienti/${newId}` };
}

export async function archiveClientAction(fd: FormData) {
  const id = String(fd.get('id')), on = fd.get('on') === '1';
  try { await q((tx) => tx.query('update clients set archived_at = case when $2 then now() else null end where id=$1', [id, on])); await flash(on ? 'Klient byl archivován.' : 'Klient byl obnoven.'); }
  catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/klienti/${id}`);
}

const contactSchema = z.object({ client: uuid, full_name: req(200), position: s(120), email, phone: s(40) });
export async function addContactAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = contactSchema.safeParse(read(fd, ['client', 'full_name', 'position', 'email', 'phone']));
  if (!p.success) return fe(p.error);
  try {
    await q((tx, ctx) => tx.query('insert into contacts(organization_id,client_id,full_name,position,email,phone) values ($1,$2,$3,$4,$5,$6)', [ctx.org.id, p.data.client, p.data.full_name, p.data.position, p.data.email, p.data.phone]));
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/klienti/${p.data.client}`);
  return { ok: 'Kontakt byl přidán.' };
}
export async function deleteContactAction(fd: FormData) {
  try { await q((tx) => tx.query('delete from contacts where id=$1', [String(fd.get('id'))])); await flash('Kontakt byl smazán.'); } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/klienti/${String(fd.get('client'))}`);
}

// ============ Areály ============
const siteSchema = z.object({ client: uuid, name: req(200), address: s(500), note: s(4000) });
export async function addSiteAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = siteSchema.safeParse(read(fd, ['client', 'name', 'address', 'note']));
  if (!p.success) return fe(p.error);
  try {
    await q((tx, ctx) => tx.query('insert into sites(organization_id,client_id,name,address,note) values ($1,$2,$3,$4,$5)', [ctx.org.id, p.data.client, p.data.name, p.data.address, p.data.note]));
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/klienti/${p.data.client}`);
  return { ok: 'Areál byl vytvořen.' };
}

// ============ Budovy ============
const buildingSchema = z.object({
  site: uuid, name: req(200), address: s(500), gps_lat: num(-90, 90), gps_lng: num(-180, 180),
  building_type: s(80), purpose: s(200), year_built: num(1000, 2100, true), floors_above: num(0, 200, true), floors_below: num(0, 50, true),
  floor_area_m2: num(0, 1e9), capacity_persons: num(0, 1e7, true), owner_name: s(200), manager_name: s(200), responsible_persons: s(1000), note: s(4000),
});
const BKEYS = ['site', 'name', 'address', 'gps_lat', 'gps_lng', 'building_type', 'purpose', 'year_built', 'floors_above', 'floors_below', 'floor_area_m2', 'capacity_persons', 'owner_name', 'manager_name', 'responsible_persons', 'note'];

export async function saveBuildingAction(_: FormState, fd: FormData): Promise<FormState> {
  const raw = read(fd, BKEYS);
  const p = buildingSchema.safeParse(raw);
  // Všechny chyby najednou: kontrola dvojice GPS i při jiných chybách
  const gpsErr = (!raw.gps_lat.trim()) !== (!raw.gps_lng.trim()) ? { [raw.gps_lat.trim() ? 'gps_lng' : 'gps_lat']: 'Zadejte obě souřadnice, nebo žádnou' } : null;
  if (!p.success) return { fieldErrors: { ...fe(p.error).fieldErrors, ...gpsErr } };
  if (gpsErr) return { fieldErrors: gpsErr };
  const id = String(fd.get('id') || '');
  const reason = String(fd.get('reason') || '').trim() || undefined;
  const d = p.data;
  const vals = [d.site, d.name, d.address, d.gps_lat, d.gps_lng, d.building_type, d.purpose, d.year_built, d.floors_above, d.floors_below, d.floor_area_m2, d.capacity_persons, d.owner_name, d.manager_name, d.responsible_persons, d.note];
  let newId = id;
  try {
    newId = await q(async (tx, ctx) => {
      if (id) {
        const r = await tx.query(`update buildings set site_id=$2,name=$3,address=$4,gps_lat=$5,gps_lng=$6,building_type=$7,purpose=$8,year_built=$9,floors_above=$10,floors_below=$11,floor_area_m2=$12,capacity_persons=$13,owner_name=$14,manager_name=$15,responsible_persons=$16,note=$17 where id=$1 returning id`, [id, ...vals]);
        if (!r.rowCount) throw Object.assign(new Error('rls'), { code: '42501', message: 'row-level security' });
        return id;
      }
      return (await tx.query(`insert into buildings(organization_id,site_id,name,address,gps_lat,gps_lng,building_type,purpose,year_built,floors_above,floors_below,floor_area_m2,capacity_persons,owner_name,manager_name,responsible_persons,note)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning id`, [ctx.org.id, ...vals])).rows[0].id;
    }, { reason });
  } catch (e) { return { error: dbErrorMessage(e) }; }
  await flash(id ? 'Budova byla uložena.' : 'Budova byla vytvořena.');
  revalidatePath('/objekty');
  return { redirect: `/objekty/${newId}` };
}

export async function archiveBuildingAction(fd: FormData) {
  const id = String(fd.get('id')), on = fd.get('on') === '1';
  try { await q((tx) => tx.query('update buildings set archived_at = case when $2 then now() else null end where id=$1', [id, on])); await flash(on ? 'Budova byla archivována.' : 'Budova byla obnovena z archivu.'); }
  catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/objekty/${id}`); revalidatePath('/objekty');
}

export async function duplicateBuildingAction(fd: FormData): Promise<ActionResult> {
  const id = String(fd.get('id'));
  let newId: string | null = null;
  try {
    newId = await q(async (tx) => {
      const r = await tx.query(`insert into buildings(organization_id,site_id,name,address,gps_lat,gps_lng,building_type,purpose,year_built,floors_above,floors_below,floor_area_m2,capacity_persons,owner_name,manager_name,responsible_persons,note)
        select organization_id,site_id,left(name || ' (kopie)',200),address,gps_lat,gps_lng,building_type,purpose,year_built,floors_above,floors_below,floor_area_m2,capacity_persons,owner_name,manager_name,responsible_persons,note from buildings where id=$1 returning id`, [id]);
      if (!r.rowCount) return null;
      const nb = r.rows[0].id;
      const fl = await tx.query('select id, organization_id, name, level, height_m, area_m2 from floors where building_id=$1', [id]);
      for (const f of fl.rows) {
        const nf = (await tx.query('insert into floors(organization_id,building_id,name,level,height_m,area_m2) values ($1,$2,$3,$4,$5,$6) returning id', [f.organization_id, nb, f.name, f.level, f.height_m, f.area_m2])).rows[0].id;
        await tx.query('insert into rooms(organization_id,floor_id,code,name,purpose,area_m2,capacity_persons) select organization_id,$2,code,name,purpose,area_m2,capacity_persons from rooms where floor_id=$1', [f.id, nf]);
      }
      return nb as string;
    });
  } catch (e) { await flash(dbErrorMessage(e)); revalidatePath(`/objekty/${id}`); return; }
  if (!newId) { await flash('Budovu se nepodařilo zkopírovat.'); return; }
  await flash('Byla vytvořena kopie budovy včetně podlaží a místností (bez dokumentů).');
  return { redirect: `/objekty/${newId}` };
}

export async function deleteBuildingAction(fd: FormData): Promise<ActionResult> {
  const id = String(fd.get('id'));
  let n = 0;
  try { n = await q(async (tx) => (await tx.query('delete from buildings where id=$1 and archived_at is not null', [id])).rowCount || 0); }
  catch (e) { await flash(dbErrorMessage(e)); revalidatePath(`/objekty/${id}`); return; }
  await flash(n ? 'Budova byla trvale smazána.' : 'Smazat lze jen archivovanou budovu a jen s oprávněním objects.delete.');
  if (n) return { redirect: '/objekty' };
  revalidatePath(`/objekty/${id}`);
}

// ============ Podlaží a místnosti ============
const floorSchema = z.object({ building: uuid, name: req(80), level: num(-50, 200, true), height_m: num(0.5, 50), area_m2: num(0, 1e9) });
export async function addFloorAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = floorSchema.safeParse(read(fd, ['building', 'name', 'level', 'height_m', 'area_m2']));
  if (!p.success) return fe(p.error);
  if (p.data.level == null) return { fieldErrors: { level: 'Zadejte číslo podlaží' } };
  try {
    await q((tx, ctx) => tx.query('insert into floors(organization_id,building_id,name,level,height_m,area_m2) values ($1,$2,$3,$4,$5,$6)', [ctx.org.id, p.data.building, p.data.name, p.data.level, p.data.height_m, p.data.area_m2]));
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return { fieldErrors: { level: 'Podlaží s tímto číslem už v budově existuje' } };
    return { error: dbErrorMessage(e) };
  }
  revalidatePath(`/objekty/${p.data.building}`);
  return { ok: 'Podlaží bylo přidáno.' };
}
export async function deleteFloorAction(fd: FormData) {
  try { await q((tx) => tx.query('delete from floors where id=$1', [String(fd.get('id'))])); await flash('Podlaží bylo smazáno včetně místností.'); } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/objekty/${String(fd.get('building'))}`);
}

const roomSchema = z.object({ building: uuid, floor: uuid, code: s(40), name: req(200), purpose: s(200), area_m2: num(0, 1e9), capacity_persons: num(0, 1e7, true) });
export async function addRoomAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = roomSchema.safeParse(read(fd, ['building', 'floor', 'code', 'name', 'purpose', 'area_m2', 'capacity_persons']));
  if (!p.success) return fe(p.error);
  try {
    await q((tx, ctx) => tx.query('insert into rooms(organization_id,floor_id,code,name,purpose,area_m2,capacity_persons) values ($1,$2,$3,$4,$5,$6,$7)', [ctx.org.id, p.data.floor, p.data.code, p.data.name, p.data.purpose, p.data.area_m2, p.data.capacity_persons]));
  } catch (e) { return { error: dbErrorMessage(e) }; }
  revalidatePath(`/objekty/${p.data.building}`);
  return { ok: 'Místnost byla přidána.' };
}
export async function deleteRoomAction(fd: FormData) {
  try { await q((tx) => tx.query('delete from rooms where id=$1', [String(fd.get('id'))])); await flash('Místnost byla smazána.'); } catch (e) { await flash(dbErrorMessage(e)); }
  revalidatePath(`/objekty/${String(fd.get('building'))}`);
}

// ============ Vzorový objekt ============
/** Vloží ukázkový třípodlažní rodinný dům (jen jednou; podruhé otevře ten stávající). */
export async function sampleHouseAction(base: string): Promise<{ error?: string; redirect?: string }> {
  const to = ['/studio/pudorys', '/studio/3d', '/studio/dvojce', '/studio/evakuace'].includes(base) ? base : '/studio/3d';
  try {
    const id = await q(async (tx, ctx) => {
      const o = ctx.org.id, have = (await tx.query('select b.id from buildings b where b.organization_id=$1 and b.name=$2 and b.archived_at is null and exists (select 1 from floor_plans p where p.building_id=b.id) limit 1', [o, SAMPLE_NAME])).rows[0];
      if (have) return have.id as string;
      const one = async (sql: string, args: unknown[]) => (await tx.query(sql, args)).rows[0]?.id as string | undefined;
      const client = await one('select id from clients where organization_id=$1 and name=$2 and archived_at is null limit 1', [o, SAMPLE_CLIENT]) || await one('insert into clients(organization_id,name,note) values ($1,$2,$3) returning id', [o, SAMPLE_CLIENT, 'Vzorová data. Můžete je kdykoli archivovat a smazat.']);
      const site = await one('select id from sites where client_id=$1 and name=$2 and archived_at is null limit 1', [client, SAMPLE_SITE]) || await one('insert into sites(organization_id,client_id,name) values ($1,$2,$3) returning id', [o, client, SAMPLE_SITE]);
      const house = sampleHouse(), persons = house.flatMap((f) => f.rooms).reduce((a, r) => a + r.persons, 0);
      const b = await one(`insert into buildings(organization_id,site_id,name,building_type,purpose,floors_above,floors_below,floor_area_m2,capacity_persons,note) values ($1,$2,$3,'Rodinný dům','Bydlení',3,0,$4,$5,'Vzorový příklad pro vyzkoušení aplikace. Dům je smyšlený a není podkladem pro posouzení.') returning id`, [o, site, SAMPLE_NAME, house.reduce((a, f) => a + f.area, 0), persons]);
      for (const f of house) {
        const fl = await one('insert into floors(organization_id,building_id,name,level,height_m,area_m2) values ($1,$2,$3,$4,$5,$6) returning id', [o, b, f.name, f.level, f.height, f.area]); const ref: Record<string, string> = {};
        for (const r of f.rooms) ref[r.id] = (await one('insert into rooms(organization_id,floor_id,code,name,area_m2,capacity_persons) values ($1,$2,$3,$4,$5,$6) returning id', [o, fl, r.code, r.name, r.area, r.persons]))!;
        const elements = f.els.map((e) => ref[e.id] ? { ...e, ref: { t: 'rooms', id: ref[e.id] } } : e);
        await tx.query('insert into floor_plans(organization_id,building_id,floor_id,data) values ($1,$2,$3,$4) on conflict (floor_id) do update set data=excluded.data', [o, b, fl, JSON.stringify({ v: 1, elements, layers: {}, underlay: null })]);
      }
      return b!;
    });
    revalidatePath('/objekty'); revalidatePath('/studio', 'layout');
    return { redirect: `${to}?budova=${id}` };
  } catch (e) { return { error: dbErrorMessage(e) }; }
}
