'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ActionForm, Field, Input, Select, Submit } from '../form';
import { bulkEntityAction } from '@/lib/actions/entity';
import { bySlug } from '@/lib/modules';
import type { Options } from '@/lib/entity';

export type TR = { id: string; cells: React.ReactNode[] };
/** Tabulka s výběrem řádků a hromadnou úpravou. */
export function EntityTable({ slug, heads, rows, options, bulk }: { slug: string; heads: { l: React.ReactNode; num?: boolean }[]; rows: TR[]; options: Options; bulk: boolean }) {
  const def = bySlug(slug)!; const [sel, setSel] = useState<Set<string>>(new Set()); const [open, setOpen] = useState(false);
  const all = rows.length > 0 && rows.every((r) => sel.has(r.id));
  return <>
    {bulk && sel.size > 0 && <div className="bulkbar"><b>{sel.size} vybráno</b><button className="btn sm primary" onClick={() => setOpen(true)}>Hromadně upravit</button><a className="btn sm" href={`/api/export/${slug}?format=xlsx&ids=${[...sel].join(',')}`}>Export výběru</a>{slug === 'zarizeni' && <a className="btn sm" href={`/zarizeni/stitky?ids=${[...sel].join(',')}`}>QR štítky</a>}<button className="btn sm ghost" onClick={() => setSel(new Set())}>Zrušit výběr</button></div>}
    <div className="table-wrap"><table className="table"><thead><tr>{bulk && <th style={{ width: 36 }}><input type="checkbox" aria-label="Vybrat vše na stránce" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} /></th>}{heads.map((h, i) => <th key={i} className={h.num ? 'num' : ''}>{h.l}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}>{bulk && <td><input type="checkbox" aria-label="Vybrat řádek" checked={sel.has(r.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} /></td>}{r.cells.map((c, i) => <td key={i} className={heads[i].num ? 'num' : ''}>{c}</td>)}</tr>)}</tbody></table></div>
    {open && <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}><div className="dialog" role="dialog" aria-modal="true" aria-label="Hromadná úprava"><h2>Upravit vybrané ({sel.size})</h2><p className="small muted">Změní se jen vyplněná pole.</p>
      <ActionForm action={bulkEntityAction} onOk={() => { setOpen(false); setSel(new Set()); }}><input type="hidden" name="_slug" value={slug} /><input type="hidden" name="ids" value={[...sel].join(',')} />
        {def.status && def.table === 'assets' && <Field label="Stav" name="b__status"><Select name="b__status" defaultValue=""><option value="">— beze změny —</option>{def.status.o.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select></Field>}
        {def.fields.filter((f) => f.bulk).map((f) => <Field key={f.k} label={f.unit ? `${f.l} (${f.unit})` : f.l} name={'b_' + f.k}>{f.t === 'ref' || f.t === 'select' ? <Select name={'b_' + f.k} defaultValue=""><option value="">— beze změny —</option>{(f.t === 'ref' ? options[f.ref!] || [] : f.o!.map((o) => ({ id: o.v, l: o.l }))).map((o) => <option key={o.id} value={o.id}>{o.l}</option>)}</Select> : <Input name={'b_' + f.k} type={f.t === 'date' ? 'date' : 'text'} />}</Field>)}
        <div className="form-actions"><button type="button" className="btn" onClick={() => setOpen(false)}>Zrušit</button><Submit>Upravit</Submit></div></ActionForm></div></div>}
  </>;
}
export function Pager({ page, pages, n, qs }: { page: number; pages: number; n: number; qs: string }) {
  const h = (p: number) => `?${qs ? qs + '&' : ''}strana=${p}`;
  return <div className="pager"><span>Záznamů: {n}</span>{pages > 1 && <>{page > 1 ? <Link className="btn sm" href={h(page - 1)}>Předchozí</Link> : <span className="btn sm" aria-disabled>Předchozí</span>}<span>{page} / {pages}</span>{page < pages ? <Link className="btn sm" href={h(page + 1)}>Další</Link> : <span className="btn sm" aria-disabled>Další</span>}</>}</div>;
}
