'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { searchManual, secText, slugOf, type Chapter } from '@/lib/manual';
/** Tučný text ve formátu **tučně**. */
export const Rich = ({ s }: { s: string }) => <>{s.split(/(\*\*[^*]+\*\*)/).map((x, i) => x.startsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : x)}</>;
/** Rozcestník nápovědy s hledáním (hledá bez ohledu na diakritiku, funguje i bez připojení). */
export function ManualIndex({ chapters, client }: { chapters: Pick<Chapter, 'id' | 'title' | 'lead' | 'group'>[]; client: boolean }) {
  const [q, setQ] = useState(''); const r = useMemo(() => searchManual(q, client), [q, client]); const groups = Array.from(new Set(chapters.map((c) => c.group)));
  return <><div className="man-search"><Search size={18} aria-hidden /><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="S čím potřebujete poradit?" aria-label="Hledat v nápovědě" /></div>
    {q.trim().length > 1 ? <section className="card" aria-live="polite"><h2 style={{ marginBottom: 8 }}>{r.length ? `Nalezeno: ${r.length}` : 'Nic jsme nenašli'}</h2>{r.length ? <ul className="rowlist">{r.slice(0, 20).map((x) => <li key={x.c.id + x.s.h}><Link href={`/napoveda/${x.c.id}#${slugOf(x.s.h)}`}><b>{x.s.h}</b><span className="small muted">{x.c.title} · {secText(x.s).slice(x.s.h.length + 1, x.s.h.length + 120)}…</span></Link></li>)}</ul> : <p className="muted">Zkuste jiné slovo, třeba „závada“, „QR“ nebo „heslo“.</p>}</section>
      : groups.map((g) => <section key={g} className="man-group"><h2>{g}</h2><div className="man-cards">{chapters.filter((c) => c.group === g).map((c) => <Link key={c.id} href={`/napoveda/${c.id}`} className="card"><b>{c.title}</b><span className="small muted">{c.lead}</span></Link>)}</div></section>)}</>;
}
