'use client';
import { useContext, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ActionForm, Field, FieldErrors, Input, Select, Submit, Textarea } from '../form';
import { saveEntityAction } from '@/lib/actions/entity';
import { bySlug, type CheckItem, type Field as F, type Item, type Level } from '@/lib/modules';
import type { CustomField, Options, OptRow } from '@/lib/entity';
import { isoToLocal } from '@/lib/format';

type V = Record<string, unknown>;
const uid = () => Math.random().toString(36).slice(2, 10);

function toText(f: F, v: unknown): string {
  if (v == null) return typeof f.def === 'function' ? f.def() : f.def || '';
  if (f.t === 'datetime') return isoToLocal(v as string); if (f.t === 'scale' || f.t === 'lines') return (v as string[]).join('\n');
  if (f.t === 'levels') return (v as Level[]).map((l) => `${l.max}; ${l.label}; ${l.tone}`).join('\n');
  if (f.t === 'num' || f.t === 'money') return String(v).replace('.', ',');
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

export function EntityForm({ slug, row, options, custom, initial, back, cancel }: { slug: string; row?: V | null; options: Options; custom: CustomField[]; initial?: Record<string, string>; back?: string; cancel: string }) {
  const def = bySlug(slug)!; const id = row?.id as string | undefined;
  const fields = def.fields.filter((f) => !f.noForm && !(f.onlyEdit && !id));
  const start = useMemo(() => Object.fromEntries(fields.map((f) => [f.k, initial?.[f.k] && !id ? initial[f.k] : toText(f, id ? row![f.k] ?? (f.t === 'bool' ? '' : f.def && f.req ? undefined : '') : undefined)])), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [dep, setDep] = useState<Record<string, string>>({ building_id: start.building_id || '', floor_id: start.floor_id || '' });
  const secs = Array.from(new Set(fields.map((f) => f.sec || '')));
  return (
    <ActionForm action={saveEntityAction} className="form">
      <input type="hidden" name="_slug" value={slug} />{id && <input type="hidden" name="_id" value={id} />}{id && row?.updated_at ? <input type="hidden" name="_updated" value={new Date(row.updated_at as string).toISOString()} /> : null}{back && <input type="hidden" name="_back" value={back} />}
      {!id && def.fields.filter((f) => f.noForm && f.t === 'ref' && initial?.[f.k]).map((f) => <input key={f.k} type="hidden" name={f.k} value={initial![f.k]} />)}
      {secs.map((s) => <section key={s} className="card"><h2 style={{ marginBottom: 14 }}>{s || 'Základní údaje'}</h2><div className="cols">{fields.filter((f) => (f.sec || '') === s).map((f) => <Ctl key={f.k} f={f} val={start[f.k]} options={options} dep={dep} setDep={setDep} />)}</div></section>)}
      {custom.length > 0 && <section className="card"><h2 style={{ marginBottom: 14 }}>Vlastní pole</h2><div className="cols">{custom.map((c) => { const v = (row?.custom as V | undefined)?.[c.key]; const n = 'c_' + c.key; return (
        <Field key={c.key} label={c.label} name={n}>{c.type === 'select' ? <Select name={n} defaultValue={String(v ?? '')}><option value="">—</option>{c.options.map((o) => <option key={o}>{o}</option>)}</Select> : c.type === 'bool' ? <Select name={n} defaultValue={v ? '1' : ''}><option value="">Ne</option><option value="1">Ano</option></Select> : <Input name={n} type={c.type === 'date' ? 'date' : 'text'} inputMode={c.type === 'number' ? 'decimal' : undefined} defaultValue={String(v ?? '')} />}</Field>); })}</div></section>}
      <section className="card flat" style={{ background: 'transparent' }}>
        {id && <Field label="Důvod změny" name="reason" help="Volitelné, uloží se do historie."><Input name="reason" maxLength={500} /></Field>}
        <div className="form-actions"><a className="btn" href={cancel}>Zrušit</a><Submit>{id ? 'Uložit změny' : 'Vytvořit'}</Submit></div>
      </section>
    </ActionForm>
  );
}

function Ctl({ f, val, options, dep, setDep }: { f: F; val: string; options: Options; dep: Record<string, string>; setDep: (fn: (d: Record<string, string>) => Record<string, string>) => void }) {
  const wide = f.wide || f.t === 'long' || f.t === 'items' || f.t === 'tplitems' || f.t === 'levels' || f.t === 'body' || f.t === 'checks';
  const label = f.unit ? `${f.l} (${f.unit})` : f.l;
  let el: React.ReactNode;
  if (f.t === 'ref') {
    let list: OptRow[] = options[f.ref!] || [];
    if (f.ref === 'floor') list = list.filter((o) => o.building_id === dep.building_id);
    if (f.ref === 'room') list = list.filter((o) => o.building_id === dep.building_id && (!dep.floor_id || o.floor_id === dep.floor_id));
    if (f.ref === 'asset') list = list.filter((o) => !dep.building_id || o.building_id === dep.building_id);
    const groups = Array.from(new Set(list.map((o) => o.g || '')));
    const missing = val && !(options[f.ref!] || []).some((o) => o.id === val);
    el = <Select key={f.ref === 'floor' || f.ref === 'room' ? dep.building_id + dep.floor_id : ''} name={f.k} defaultValue={list.some((o) => o.id === val) || missing ? val : ''} required={f.req} onChange={(e) => { const v = e.target.value; if (f.k === 'building_id') setDep(() => ({ building_id: v, floor_id: '' })); if (f.k === 'floor_id') setDep((d) => ({ ...d, floor_id: v })); }}>
      <option value="">{f.req ? '— vyberte —' : '—'}</option>{missing && <option value={val}>(současná hodnota)</option>}
      {groups.length > 1 || groups[0] ? groups.map((g) => <optgroup key={g} label={g}>{list.filter((o) => (o.g || '') === g).map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}</optgroup>) : list.map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}</Select>;
  } else if (f.t === 'select') el = <Select name={f.k} defaultValue={val} required={f.req}>{!f.req && <option value="">—</option>}{f.o!.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select>;
  else if (f.t === 'bool') return <div className="field"><input type="hidden" name={'_b_' + f.k} value="1" /><span className="label">{f.l}</span><label className="check"><input type="checkbox" name={f.k} value="1" defaultChecked={val === '1' || val === 'true'} /> Ano</label></div>;
  else if (f.t === 'long' || f.t === 'scale' || f.t === 'lines' || f.t === 'levels') el = <Textarea name={f.k} defaultValue={val} rows={f.t === 'long' ? 3 : 5} />;
  else if (f.t === 'body') el = <BodyEditor name={f.k} val={val} />;
  else if (f.t === 'items') el = <ItemsEditor name={f.k} val={val} />;
  else if (f.t === 'tplitems') el = <TplEditor name={f.k} val={val} />;
  else if (f.t === 'checks') el = <ChecksEditor name={f.k} val={val} />;
  else { const type = f.t === 'date' ? 'date' : f.t === 'datetime' ? 'datetime-local' : 'text'; el = <><Input name={f.k} type={type} defaultValue={val} required={f.req} inputMode={f.t === 'int' ? 'numeric' : f.t === 'num' || f.t === 'money' ? 'decimal' : undefined} list={f.suggest ? 'dl-' + f.k : undefined} />{f.suggest && <datalist id={'dl-' + f.k}>{f.suggest.map((s) => <option key={s} value={s} />)}</datalist>}</>; }
  return <div style={wide ? { gridColumn: '1 / -1' } : undefined}><Field label={f.t === 'money' ? `${label} (Kč)` : label} name={f.k} help={f.help} required={f.req}>{el}</Field></div>;
}

function Err({ name }: { name: string }) { const e = useContext(FieldErrors)[name]; return e ? <span className="sr-only">{e}</span> : null; }

function ItemsEditor({ name, val }: { name: string; val: string }) {
  type R = { id: string; name: string; qty: string; unit: string; price: string; vat: string };
  const [rows, setRows] = useState<R[]>(() => { let a: Item[] = []; try { a = JSON.parse(val || '[]'); } catch { /* prázdné */ } return (a.length ? a : [{ name: '', qty: 1, unit: 'ks', price: 0, vat: 21 }]).map((x) => ({ id: uid(), name: x.name, qty: String(x.qty).replace('.', ','), unit: x.unit, price: String(x.price).replace('.', ','), vat: String(x.vat) })); });
  const n = (s: string) => Number(s.replace(/[\s\u00a0]/g, '').replace(',', '.')) || 0;
  const set = (id: string, k: keyof R, v: string) => setRows((r) => r.map((x) => x.id === id ? { ...x, [k]: v } : x));
  const net = rows.reduce((a, r) => a + n(r.qty) * n(r.price), 0), vat = rows.reduce((a, r) => a + n(r.qty) * n(r.price) * n(r.vat) / 100, 0);
  const kc = (x: number) => x.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kč';
  return <div><input type="hidden" name={name} value={JSON.stringify(rows.map((r) => ({ name: r.name, qty: n(r.qty), unit: r.unit, price: n(r.price), vat: n(r.vat) })))} /><Err name={name} />
    <div className="table-wrap"><table className="table items"><thead><tr><th style={{ minWidth: 220 }}>Položka</th><th>Množství</th><th>Jedn.</th><th>Cena/jedn.</th><th>DPH %</th><th className="num">Bez DPH</th><th /></tr></thead><tbody>
      {rows.map((r, i) => <tr key={r.id}><td><input className="input" value={r.name} onChange={(e) => set(r.id, 'name', e.target.value)} aria-label={`Název položky ${i + 1}`} /></td><td><input className="input" style={{ width: 80 }} value={r.qty} inputMode="decimal" onChange={(e) => set(r.id, 'qty', e.target.value)} aria-label="Množství" /></td><td><input className="input" style={{ width: 70 }} value={r.unit} onChange={(e) => set(r.id, 'unit', e.target.value)} aria-label="Jednotka" /></td><td><input className="input" style={{ width: 110 }} value={r.price} inputMode="decimal" onChange={(e) => set(r.id, 'price', e.target.value)} aria-label="Cena za jednotku" /></td><td><input className="input" style={{ width: 70 }} value={r.vat} inputMode="decimal" onChange={(e) => set(r.id, 'vat', e.target.value)} aria-label="Sazba DPH" /></td><td className="num">{kc(n(r.qty) * n(r.price))}</td><td><button type="button" className="btn icon sm ghost" aria-label="Odebrat položku" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><Trash2 /></button></td></tr>)}
    </tbody></table></div>
    <div className="row" style={{ marginTop: 10 }}><button type="button" className="btn sm" onClick={() => setRows((r) => [...r, { id: uid(), name: '', qty: '1', unit: 'ks', price: '0', vat: r.at(-1)?.vat ?? '21' }])}><Plus />Přidat položku</button><div className="grow" /><span className="muted">Základ {kc(net)} · DPH {kc(vat)} · <b style={{ color: 'var(--ink)' }}>Celkem {kc(net + vat)}</b></span></div></div>;
}
function TplEditor({ name, val }: { name: string; val: string }) {
  const [rows, setRows] = useState<CheckItem[]>(() => { try { return JSON.parse(val || '[]'); } catch { return []; } });
  const set = (i: number, p: Partial<CheckItem>) => setRows((r) => r.map((x, k) => k === i ? { ...x, ...p } : x));
  const move = (i: number, d: number) => setRows((r) => { const a = [...r], j = i + d; if (j < 0 || j >= a.length) return r; [a[i], a[j]] = [a[j], a[i]]; return a; });
  return <div className="stack"><input type="hidden" name={name} value={JSON.stringify(rows)} />
    {rows.length === 0 && <p className="small muted" style={{ margin: 0 }}>Zatím žádné kontrolní body.</p>}
    {rows.map((r, i) => <div key={r.id} className="tpl-row"><span className="dim small">{i + 1}.</span><input className="input" value={r.label} placeholder="Co se kontroluje" onChange={(e) => set(i, { label: e.target.value })} aria-label={`Kontrolní bod ${i + 1}`} />
      <select className="input" value={r.type} onChange={(e) => set(i, { type: e.target.value as CheckItem['type'] })} aria-label="Typ odpovědi"><option value="stav">Vyhovuje / nevyhovuje</option><option value="anone">Ano / ne</option><option value="cislo">Číslo</option><option value="text">Text</option></select>
      <input className="input" value={r.unit || ''} placeholder="jedn." disabled={r.type !== 'cislo'} onChange={(e) => set(i, { unit: e.target.value })} aria-label="Jednotka" />
      <label className="check small"><input type="checkbox" checked={!!r.required} onChange={(e) => set(i, { required: e.target.checked })} />Povinné</label>
      <span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}><button type="button" className="btn icon sm ghost" onClick={() => move(i, -1)} aria-label="Posunout nahoru">↑</button><button type="button" className="btn icon sm ghost" onClick={() => move(i, 1)} aria-label="Posunout dolů">↓</button><button type="button" className="btn icon sm ghost" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} aria-label="Odebrat"><Trash2 /></button></span></div>)}
    <div><button type="button" className="btn sm" onClick={() => setRows((r) => [...r, { id: uid(), label: '', type: 'stav', required: true }])}><Plus />Přidat kontrolní bod</button></div></div>;
}
function ChecksEditor({ name, val }: { name: string; val: string }) {
  const [list] = useState<{ t: string; done: boolean }[]>(() => { try { return JSON.parse(val || '[]'); } catch { return []; } });
  const [text, setText] = useState(() => list.map((x) => x.t).join('\n'));
  return <><input type="hidden" name={name} value={JSON.stringify(text.split('\n').filter((t) => t.trim()).map((t) => ({ t: t.trim(), done: !!list.find((x) => x.t === t.trim())?.done })))} /><textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label="Checklist" /></>;
}
const VARS: [string, string][] = [['{{organizace.nazev}}', 'Organizace'], ['{{klient.nazev}}', 'Klient'], ['{{budova.nazev}}', 'Budova'], ['{{budova.adresa}}', 'Adresa budovy'], ['{{budova.typ}}', 'Typ objektu'], ['{{budova.plocha}}', 'Plocha'], ['{{budova.kapacita}}', 'Kapacita osob'], ['{{budova.spravce}}', 'Správce'], ['{{datum}}', 'Dnešní datum'], ['{{autor}}', 'Autor'], ['[[podlazi]]', 'Tabulka podlaží'], ['[[mistnosti]]', 'Tabulka místností'], ['[[pozarni_useky]]', 'Tabulka požárních úseků'], ['[[zarizeni]]', 'Tabulka zařízení'], ['[[kontroly]]', 'Tabulka kontrol'], ['[[zavady]]', 'Tabulka závad'], ['[[rizika]]', 'Tabulka rizik'], ['[[pudorysy]]', 'Půdorysy podlaží'], ['[[graf_zarizeni]]', 'Graf zařízení'], ['[[graf_zavad]]', 'Graf závad'], ['[[fotografie]]', 'Fotografie budovy'], ['---', 'Zalomení stránky']];
function BodyEditor({ name, val }: { name: string; val: string }) {
  const [t, setT] = useState(val);
  const ins = (s: string) => { const el = document.getElementById('f-' + name) as HTMLTextAreaElement; const a = el.selectionStart, b = el.selectionEnd; setT(t.slice(0, a) + s + t.slice(b)); requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + s.length; }); };
  return <div className="stack"><div className="row" style={{ gap: 6 }}>{VARS.map(([k, l]) => <button key={k} type="button" className="btn sm" title={k} onClick={() => ins(k.startsWith('{{') ? k : `\n${k}\n`)}>{l}</button>)}</div>
    <Textarea name={name} rows={22} value={t} onChange={(e) => setT(e.target.value)} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} />
    <span className="help small dim"># Nadpis, ## Podnadpis, - odrážka, **tučně**, | tabulka | takto |. Proměnné se doplní z databáze při generování.</span></div>;
}
