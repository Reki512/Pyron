'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Minus, X } from 'lucide-react';
import type { CheckItem } from '@/lib/modules';
import { saveProtocolAction, submitProtocolAction, type ProtocolInput } from '@/lib/actions/panels';
import { toast } from '../toaster';

export type PAsset = { id: string; code: string; name: string; result: string | null; note: string | null };
type A = Record<string, { v?: string; n?: string }>;
const RES = [['vyhovuje', 'Vyhovuje', 'ok'], ['s_vyhradami', 'S výhradami', 'warn'], ['nevyhovuje', 'Nevyhovuje', 'bad']] as const;

export function Choice({ value, onChange, options, label }: { value: string | null | undefined; onChange: (v: string) => void; options: readonly (readonly [string, string, string])[]; label: string }) {
  return <div className="choice" role="radiogroup" aria-label={label}>{options.map(([v, l, t]) => <button key={v} type="button" role="radio" aria-checked={value === v} className={(value === v ? 'on ' : '') + t} onClick={() => onChange(value === v ? '' : v)}>{t === 'ok' ? <Check size={16} /> : t === 'bad' ? <X size={16} /> : <Minus size={16} />}{l}</button>)}</div>;
}
/** Podpis prstem / myší uložený jako SVG křivka. */
export function SignaturePad({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const ref = useRef<SVGSVGElement>(null); const [d, setD] = useState(value || ''); const on = useRef(false);
  const pt = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return `${Math.round((e.clientX - r.left) / r.width * 500)} ${Math.round((e.clientY - r.top) / r.height * 160)}`; };
  return <div className="sigpad"><svg ref={ref} viewBox="0 0 500 160" onPointerDown={(e) => { on.current = true; e.currentTarget.setPointerCapture(e.pointerId); setD((x) => `${x}M${pt(e)}`); }} onPointerMove={(e) => { if (on.current) setD((x) => x.length < 55000 ? `${x}L${pt(e)}` : x); }} onPointerUp={() => { on.current = false; onChange(d || null); }} role="img" aria-label="Plocha pro podpis"><path d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>{d ? <button type="button" className="btn sm ghost" onClick={() => { setD(''); onChange(null); }}>Smazat podpis</button> : <span className="dim small">Podepište se sem (nepovinné)</span>}</div>;
}
export function ProtocolFields({ items, st, set, assets }: { items: CheckItem[]; st: ProtocolInput; set: (p: Partial<ProtocolInput>) => void; assets: PAsset[] }) {
  const a = st.answers as A; const setA = (id: string, p: { v?: string; n?: string }) => set({ answers: { ...a, [id]: { ...a[id], ...p } } }); const done = items.filter((c) => a[c.id]?.v).length;
  return <>
    {items.length > 0 && <div><div className="row small muted" style={{ marginBottom: 8 }}><span>Vyplněno {done} z {items.length}</span><div className="progress grow"><i style={{ width: `${items.length ? done / items.length * 100 : 0}%` }} /></div></div>
      {items.map((c, i) => <div key={c.id} className="check-item"><div><span className="dim">{i + 1}.</span> {c.label}{c.required && <span className="dim"> *</span>}</div>
        {c.type === 'stav' ? <Choice label={c.label} value={a[c.id]?.v} onChange={(v) => setA(c.id, { v })} options={[['ok', 'Vyhovuje', 'ok'], ['nok', 'Nevyhovuje', 'bad'], ['na', 'Neposuzováno', '']]} /> : c.type === 'anone' ? <Choice label={c.label} value={a[c.id]?.v} onChange={(v) => setA(c.id, { v })} options={[['ano', 'Ano', 'ok'], ['ne', 'Ne', 'bad']]} /> : <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input" inputMode={c.type === 'cislo' ? 'decimal' : undefined} value={a[c.id]?.v || ''} onChange={(e) => setA(c.id, { v: e.target.value })} aria-label={c.label} />{c.unit && <span className="muted">{c.unit}</span>}</div>}
        {(a[c.id]?.v === 'nok' || a[c.id]?.v === 'ne' || a[c.id]?.n) && <input className="input" placeholder="Poznámka ke zjištění" value={a[c.id]?.n || ''} onChange={(e) => setA(c.id, { n: e.target.value })} aria-label="Poznámka" />}</div>)}</div>}
    {assets.length > 0 && <div><h3 style={{ marginBottom: 8 }}>Zařízení ({assets.length})</h3><button type="button" className="btn sm" style={{ marginBottom: 6 }} onClick={() => set({ assets: st.assets.map((x) => x.result ? x : { ...x, result: 'vyhovuje' }) })}>Zbývající označit jako vyhovující</button>
      {assets.map((x) => { const s = st.assets.find((y) => y.id === x.id)!; const up = (p: Partial<typeof s>) => set({ assets: st.assets.map((y) => y.id === x.id ? { ...y, ...p } : y) }); return <div key={x.id} className="check-item"><div><b>{x.code}</b> {x.name}</div><Choice label={x.name} value={s.result} onChange={(v) => up({ result: v || null })} options={[['vyhovuje', 'Vyhovuje', 'ok'], ['nevyhovuje', 'Nevyhovuje', 'bad'], ['nekontrolovano', 'Nekontrolováno', '']]} />{(s.result === 'nevyhovuje' || s.note) && <input className="input" placeholder="Poznámka" value={s.note} onChange={(e) => up({ note: e.target.value })} aria-label="Poznámka k zařízení" />}</div>; })}</div>}
    <div><h3 style={{ marginBottom: 8 }}>Celkový výsledek *</h3><Choice label="Celkový výsledek" value={st.result} onChange={(v) => set({ result: v || null })} options={RES} /></div>
    <label className="field"><span className="label">Závěr a doporučení</span><textarea className="input" rows={3} value={st.summary} onChange={(e) => set({ summary: e.target.value })} /></label>
    <label className="field"><span className="label">Kontrolu provedl (jméno) *</span><input className="input" value={st.signed_name} onChange={(e) => set({ signed_name: e.target.value })} autoComplete="name" /></label>
    <SignaturePad value={st.signature} onChange={(v) => set({ signature: v })} /></>;
}
export const initProtocol = (i: { id: string; answers: unknown; result: string | null; summary: string | null; signed_name: string | null; signature: string | null; updated_at: string }, assets: PAsset[], me: string): ProtocolInput => ({ id: i.id, answers: (i.answers || {}) as A, result: i.result, summary: i.summary || '', signed_name: i.signed_name || me, signature: i.signature, assets: assets.map((a) => ({ id: a.id, result: a.result, note: a.note || '' })), base: new Date(i.updated_at).toISOString() });
/** Vyplnění protokolu s automatickým ukládáním. */
export function ProtocolForm({ row, items, assets, me }: { row: Parameters<typeof initProtocol>[0]; items: CheckItem[]; assets: PAsset[]; me: string }) {
  const [st, setSt] = useState(() => initProtocol(row, assets, me)); const [state, setState] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved'); const router = useRouter(); const t = useRef<ReturnType<typeof setTimeout> | null>(null); const cur = useRef(st); cur.current = st; const busy = useRef(false);
  const save = async () => { if (busy.current) return false; busy.current = true; setState('saving'); const r = await saveProtocolAction(cur.current); busy.current = false; if (r.error) { setState('error'); toast(r.error, 'bad'); return false; } setSt((s) => ({ ...s, base: r.updated_at })); cur.current = { ...cur.current, base: r.updated_at }; setState('saved'); return true; };
  const set = (p: Partial<ProtocolInput>) => { setSt((s) => ({ ...s, ...p })); setState('dirty'); if (t.current) clearTimeout(t.current); t.current = setTimeout(save, 1500); };
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const submit = async () => { if (t.current) clearTimeout(t.current); setState('saving'); const r = await submitProtocolAction(cur.current); if (r.error) { setState('error'); toast(r.error, 'bad'); router.refresh(); return; } toast(r.ok!); router.refresh(); };
  return <div className="stack" style={{ gap: 20 }}><ProtocolFields items={items} st={st} set={set} assets={assets} />
    <div className="form-actions" style={{ alignItems: 'center' }}><span className="small muted" style={{ marginRight: 'auto' }} role="status">{{ saved: 'Uloženo', dirty: 'Neuložené změny…', saving: 'Ukládám…', error: 'Neuloženo' }[state]}</span><button type="button" className="btn" onClick={save} disabled={state === 'saving'}>Uložit</button><button type="button" className="btn primary" onClick={submit} disabled={state === 'saving'}>Odeslat ke schválení</button></div></div>;
}
