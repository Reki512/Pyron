import 'server-only';
import type { Tx } from './db';
import type { OrgCtx } from './org';
import { REF_TABLE, type CheckItem, type EntityDef, type Field, type Item, type RefKind } from './modules';
import { localToIso } from './format';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type CustomField = { id: string; key: string; label: string; type: 'text' | 'number' | 'date' | 'select' | 'bool'; options: string[] };
export type SP = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const like = (s: string) => '%' + s.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
export const PAGE = 50;

/** Sestaví podmínky seznamu. Názvy sloupců pocházejí jen z definice modulu, hodnoty jsou vždy parametry. */
function where(def: EntityDef, ctx: OrgCtx, sp: SP) {
  const args: unknown[] = [ctx.org.id];
  const w: string[] = [def.table === 'regulations' ? '(t.organization_id=$1 or t.organization_id is null)' : 't.organization_id=$1'];
  const add = (sql: string, v: unknown) => { args.push(v); w.push(sql.replaceAll('?', `$${args.length}`)); };
  const s = one(sp.q).trim().slice(0, 100);
  if (s) add('(' + def.search.map((c) => `t.${c} ilike ?`).join(' or ') + ')', like(s));
  const st = one(sp.stav);
  if (def.status && st && def.status.o.some((o) => o.v === st)) add(`t.${def.status.k}=?`, st);
  if (def.table === 'assets' && !st) w.push("t.status<>'vyrazeno'");
  for (const f of def.fields) {
    const v = one(sp['f_' + f.k]); if (!f.filter || !v) continue;
    if (f.t === 'ref' && UUID.test(v)) add(`t.${f.k}=?`, v); else if (f.t === 'select' && f.o?.some((o) => o.v === v)) add(`t.${f.k}=?`, v);
  }
  if (UUID.test(one(sp.budova)) && def.fields.some((f) => f.k === 'building_id')) add('t.building_id=?', one(sp.budova));
  if (one(sp.moje) === '1') { const u = def.fields.find((f) => f.ref === 'user'); if (u) add(`t.${u.k}=?`, ctx.user.id); }
  if (def.table === 'assets') { const l = one(sp.lhuta); if (l === 'prosla') w.push('t.next_inspection_on < current_date'); if (l === '30') w.push('t.next_inspection_on between current_date and current_date + 30'); if (l === 'bez') w.push('t.next_inspection_on is null'); }
  if (def.table === 'invoices' && one(sp.po_splatnosti)) w.push("t.status in ('vystavena','castecne') and t.due_on < current_date");
  if (def.table === 'defects' && one(sp.otevrene)) w.push("t.status not in ('odstranena','uzavrena')");
  if (one(sp.od) && def.dateKey && /^\d{4}-\d\d-\d\d$/.test(one(sp.od))) add(`t.${def.dateKey}>=?`, one(sp.od));
  if (one(sp.do) && def.dateKey && /^\d{4}-\d\d-\d\d$/.test(one(sp.do))) add(`t.${def.dateKey}<?::date+1`, one(sp.do));
  return { sql: w.join(' and '), args };
}
const refFields = (def: EntityDef) => def.fields.filter((f) => f.t === 'ref');
const refSelect = (fs: Field[]) => fs.map((f) => { const r = REF_TABLE[f.ref!]; return `(select ${r.label} from ${r.table} x where x.id=t.${f.k}) as "${f.k}__l"`; });
const dateCols = (def: EntityDef) => def.fields.filter((f) => f.t === 'date').map((f) => f.k);

export async function listRows(tx: Tx, ctx: OrgCtx, def: EntityDef, sp: SP, opts: { limit?: number; all?: boolean } = {}) {
  const { sql, args } = where(def, ctx, sp);
  const cols = new Set<string>(['id', 'updated_at', ...def.fields.filter((f) => (opts.all ? !['body'].includes(f.t) : f.list) ).map((f) => f.k)]);
  if (def.code) cols.add('code'); if (def.status) cols.add(def.status.k); cols.add(def.name); if (def.table === 'regulations') cols.add('organization_id'); if (def.dateKey) cols.add(def.dateKey);
  if (def.table === 'risks') cols.add('method_id'); if (def.custom && opts.all) cols.add('custom');
  const refs = refFields(def).filter((f) => opts.all || f.list);
  const sortKey = one(sp.razeni).replace(/^-/, ''); const sf = def.fields.find((f) => f.k === sortKey && f.list);
  const order = sortKey === 'code' && def.code ? `t.code ${one(sp.razeni).startsWith('-') ? 'desc' : ''}` : sf ? `${sf.t === 'ref' ? `"${sf.k}__l"` : `t.${sf.k}`} ${one(sp.razeni).startsWith('-') ? 'desc' : ''} nulls last` : def.sort;
  const page = Math.max(1, Number(one(sp.strana)) || 1), limit = opts.limit ?? PAGE;
  const n = (await tx.query(`select count(*)::int n from ${def.table} t where ${sql}`, args)).rows[0].n as number;
  const rows = (await tx.query(`select ${[...cols].map((c) => 't.' + c).concat(refSelect(refs)).join(', ')} from ${def.table} t where ${sql} order by ${order}, t.id limit ${limit} offset ${opts.limit ? 0 : (page - 1) * limit}`, args)).rows as Row[];
  const counts = def.status ? (await tx.query(`select t.${def.status.k} s, count(*)::int n from ${def.table} t where t.organization_id=$1 group by 1`, [ctx.org.id])).rows as { s: string; n: number }[] : [];
  return { rows, n, page, pages: Math.max(1, Math.ceil(n / limit)), counts };
}

export async function getRow(tx: Tx, def: EntityDef, id: string): Promise<Row | null> {
  return (await tx.query(`select t.*${refFields(def).length ? ', ' + refSelect(refFields(def)).join(', ') : ''}${def.code || def.fields.some((f) => f.k === 'building_id') ? '' : ''} from ${def.table} t where t.id=$1`, [id])).rows[0] || null;
}

export type OptRow = { id: string; l: string; building_id?: string; floor_id?: string; client_id?: string | null; g?: string };
export type Options = Partial<Record<RefKind, OptRow[]>>;
export async function loadOptions(tx: Tx, org: string, kinds: Iterable<RefKind>): Promise<Options> {
  const S: Partial<Record<RefKind, string>> = {
    building: `select b.id, b.name l, c.name g, b.client_id from buildings b join clients c on c.id=b.client_id where b.organization_id=$1 and b.archived_at is null order by c.name, b.name limit 3000`,
    floor: 'select id, name l, building_id from floors where organization_id=$1 order by level desc limit 10000', room: `select r.id, coalesce(r.code||' ','')||r.name l, r.floor_id, f.building_id from rooms r join floors f on f.id=r.floor_id where r.organization_id=$1 order by r.code nulls last, r.name limit 20000`,
    asset: `select id, code||' · '||name l, building_id from assets where organization_id=$1 and status<>'vyrazeno' order by code limit 5000`, client: 'select id, name l from clients where organization_id=$1 and archived_at is null order by name limit 3000',
    user: 'select user_id id, coalesce(full_name, email) l from org_members($1) where client_id is null order by 2', category: 'select id, name l from asset_categories where organization_id is null or organization_id=$1 order by organization_id nulls first, sort, name',
    inspection_template: `select id, name l from inspection_templates where organization_id=$1 and active order by name`, risk_method: `select id, name||' (v'||version||')' l from risk_methods where organization_id=$1 and active order by name`,
    job: `select id, code||' · '||title l, client_id from jobs where organization_id=$1 and status not in ('uzavreno','ztraceno') order by created_at desc limit 500`,
  };
  const out: Options = {};
  for (const k of new Set(kinds)) if (S[k]) out[k] = (await tx.query(S[k]!, [org])).rows;
  return out;
}
export const refKinds = (def: EntityDef, pred: (f: Field) => boolean = () => true) => refFields(def).filter((f) => pred(f)).map((f) => f.ref!);
export async function customFields(tx: Tx, org: string, def: EntityDef): Promise<CustomField[]> {
  return def.custom ? (await tx.query('select id, key, label, type, options from custom_fields where organization_id=$1 and entity=$2 order by sort, label', [org, def.table])).rows : [];
}

export const parseNum = (v: string) => Number(v.replace(/[\s\u00a0]/g, '').replace(',', '.'));
/** Ověří jednu hodnotu podle definice pole. */
export function parseField(f: Field, raw: string): { v?: unknown; e?: string } {
  const s = raw.trim();
  if (f.t === 'bool') return { v: s === '1' || s === 'on' || s === 'true' };
  if (!s) return f.req ? { e: 'Povinné pole' } : { v: f.t === 'checks' || f.t === 'items' || f.t === 'tplitems' ? '[]' : null };
  switch (f.t) {
    case 'text': case 'long': case 'body': { const m = f.max ?? (f.t === 'text' ? 200 : f.t === 'body' ? 200000 : 4000); if (s.length > m) return { e: `Nejvýše ${m} znaků` };
      if (f.k === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return { e: 'Neplatný e-mail' }; if (f.k === 'url' && !/^https?:\/\/\S+$/.test(s)) return { e: 'Odkaz musí začínat https://' }; return { v: s }; }
    case 'int': case 'num': case 'money': { const n = parseNum(s), min = f.min ?? 0, max = f.max ?? 1e11; if (!Number.isFinite(n) || (f.t === 'int' && !Number.isInteger(n))) return { e: f.t === 'int' ? 'Zadejte celé číslo' : 'Zadejte číslo' }; if (n < min || n > max) return { e: `Zadejte hodnotu ${min}–${max}` }; return { v: n }; }
    case 'date': return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && s >= '1900' && s < '2200' ? { v: s } : { e: 'Neplatné datum' };
    case 'datetime': { const iso = localToIso(s); return iso ? { v: iso } : { e: 'Neplatné datum a čas' }; }
    case 'select': return f.o!.some((o) => o.v === s) ? { v: s } : { e: 'Neplatný výběr' };
    case 'ref': return UUID.test(s) ? { v: s } : { e: 'Neplatný výběr' };
    case 'lines': return { v: s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 100) };
    case 'multi': return { v: s.split(',').filter(Boolean) };
    case 'scale': { const a = s.split('\n').map((x) => x.trim()).filter(Boolean); return a.length >= 2 && a.length <= 10 ? { v: JSON.stringify(a.map((x) => x.slice(0, 80))) } : { e: 'Zadejte 2 až 10 stupňů' }; }
    case 'levels': { const a = s.split('\n').filter((x) => x.trim()).map((x) => { const [m, l, t] = x.split(';').map((y) => y.trim()); return { max: Number(m), label: l, tone: ['ok', 'warn', 'bad'].includes(t) ? t : '' }; });
      if (!a.length || a.some((x) => !(x.max > 0) || !x.label)) return { e: 'Formát řádku: skóre; název; barva' }; return { v: JSON.stringify(a.sort((x, y) => x.max - y.max)) }; }
    case 'checks': { try { const a = JSON.parse(s); if (!Array.isArray(a) || a.length > 200) throw 0; return { v: JSON.stringify(a.map((x) => ({ t: String(x.t).slice(0, 300), done: !!x.done })).filter((x) => x.t.trim())) }; } catch { return { e: 'Neplatný checklist' }; } }
    case 'tplitems': { try { const a = JSON.parse(s) as CheckItem[]; if (!Array.isArray(a) || a.length > 300) throw 0; const c = a.map((x) => ({ id: String(x.id).slice(0, 40), label: String(x.label || '').trim().slice(0, 500), type: ['stav', 'text', 'cislo', 'anone'].includes(x.type) ? x.type : 'stav', required: !!x.required, unit: x.unit ? String(x.unit).slice(0, 20) : undefined })).filter((x) => x.label); return { v: JSON.stringify(c) }; } catch { return { e: 'Neplatné kontrolní body' }; } }
    case 'items': { try { const a = JSON.parse(s) as Item[]; if (!Array.isArray(a) || a.length > 300) throw 0;
      const c = a.filter((x) => String(x.name || '').trim() || x.price).map((x) => ({ name: String(x.name || '').trim().slice(0, 500), qty: Number(x.qty), unit: String(x.unit || 'ks').slice(0, 20), price: Number(x.price), vat: Number(x.vat) }));
      if (c.some((x) => !x.name)) return { e: 'Každá položka musí mít název' }; if (c.some((x) => ![x.qty, x.price, x.vat].every(Number.isFinite) || Math.abs(x.qty) > 1e7 || Math.abs(x.price) > 1e10 || x.vat < 0 || x.vat > 100)) return { e: 'Zkontrolujte množství, cenu a DPH položek' }; return { v: JSON.stringify(c) }; } catch { return { e: 'Neplatné položky' }; } }
  }
}
export function parseCustom(cf: CustomField[], get: (k: string) => string) {
  const v: Record<string, unknown> = {}, e: Record<string, string> = {};
  for (const c of cf) { const s = get('c_' + c.key).trim(); if (c.type === 'bool') { v[c.key] = s === '1'; continue; } if (!s) continue;
    if (c.type === 'number') { const n = parseNum(s); if (!Number.isFinite(n)) e['c_' + c.key] = 'Zadejte číslo'; else v[c.key] = n; }
    else if (c.type === 'select' && !c.options.includes(s)) e['c_' + c.key] = 'Neplatný výběr'; else v[c.key] = s.slice(0, 2000); }
  return { v, e };
}
export { dateCols };
