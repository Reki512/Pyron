'use client';
import { useState } from 'react';
import Link from 'next/link';
import { moveCardAction } from '@/lib/actions/entity';
import { bySlug } from '@/lib/modules';
import { toast } from '../toaster';

export type Card = { id: string; status: string; title: string; code?: string; lines: string[]; badge?: { l: string; tone?: string }; late?: boolean };
/** Kanban podle stavů modulu. Přesun myší nebo přes výběr (dotyk, klávesnice); povolené přechody hlídá databáze. */
export function Kanban({ slug, cards, write }: { slug: string; cards: Card[]; write: boolean }) {
  const def = bySlug(slug)!; const [list, setList] = useState(cards); const [over, setOver] = useState('');
  const move = async (id: string, to: string) => { const c = list.find((x) => x.id === id); if (!c || c.status === to) return; const from = c.status;
    if (!def.status!.next[from]?.includes(to)) { toast(`Přechod do stavu ${def.status!.o.find((o) => o.v === to)!.l} není povolen.`, 'bad'); return; }
    setList((l) => l.map((x) => x.id === id ? { ...x, status: to } : x)); const r = await moveCardAction(slug, id, to); if (r.error) { toast(r.error, 'bad'); setList((l) => l.map((x) => x.id === id ? { ...x, status: from } : x)); } };
  return <div className="kanban">{def.status!.o.map((s) => { const cs = list.filter((c) => c.status === s.v); return <section key={s.v} className={'kcol' + (over === s.v ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(s.v); }} onDragLeave={() => setOver('')} onDrop={(e) => { e.preventDefault(); setOver(''); move(e.dataTransfer.getData('text/plain'), s.v); }} aria-label={s.l}>
    <header><span className={'badge ' + (s.tone || '')}>{s.l}</span><span className="dim small">{cs.length}</span></header>
    {cs.map((c) => <article key={c.id} className="kcard" draggable={write} onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}><Link href={`/${slug}/${c.id}`}>{c.title}</Link>{c.lines.filter(Boolean).map((l, i) => <div key={i} className="small muted">{l}</div>)}<div className="row" style={{ gap: 6, marginTop: 6 }}>{c.badge && <span className={'badge ' + (c.badge.tone || '')}>{c.badge.l}</span>}{c.late && <span className="badge bad">po termínu</span>}<span className="grow" />{write && (def.status!.next[c.status]?.length ?? 0) > 0 && <select className="input ksel" value="" onChange={(e) => move(c.id, e.target.value)} aria-label={`Přesunout ${c.title}`}><option value="">Přesunout…</option>{def.status!.next[c.status].map((n) => <option key={n} value={n}>{def.status!.o.find((o) => o.v === n)!.l}</option>)}</select>}</div></article>)}</section>; })}</div>;
}
