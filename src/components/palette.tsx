'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NavItem } from './shell';

type Hit = { href: string; label: string; meta?: string; group: string };

/** Command palette (Ctrl+K): navigace + globální vyhledávání (výsledky podléhají oprávněním přes RLS). */
export function CommandPalette({ nav, onClose, onGo }: { nav: NavItem[]; onClose: () => void; onGo: (href: string) => void }) {
  const [qs, setQs] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [i, setI] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
  useEffect(() => {
    const t = qs.trim();
    if (t.length < 2) { setHits([]); return; }
    const ctrl = new AbortController();
    const id = setTimeout(() => {
      fetch('/api/search?q=' + encodeURIComponent(t), { signal: ctrl.signal }).then((r) => r.ok ? r.json() : { hits: [] }).then((d) => setHits(d.hits || [])).catch(() => {});
    }, 160);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [qs]);
  const actions: Hit[] = useMemo(() => {
    const t = qs.trim().toLowerCase();
    const base: Hit[] = [
      ...nav.map((n) => ({ href: n.href, label: n.label, group: 'Přejít na' })),
      { href: '/objekty/novy', label: 'Nová budova', group: 'Akce' },
      { href: '/klienti?novy=1', label: 'Nový klient', group: 'Akce' },
      { href: '/dokumenty?nahrat=1', label: 'Nahrát dokument', group: 'Akce' },
    ];
    return t ? base.filter((a) => a.label.toLowerCase().includes(t)) : base;
  }, [qs, nav]);
  const all = [...hits, ...actions];
  useEffect(() => setI(0), [qs, hits.length]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(all.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    else if (e.key === 'Enter' && all[i]) { e.preventDefault(); onGo(all[i].href); }
    else if (e.key === 'Escape') onClose();
  };
  let lastGroup = '';
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Hledat a přejít">
        <input ref={inp} value={qs} onChange={(e) => setQs(e.target.value)} onKeyDown={onKey} placeholder="Hledat objekty, klienty, dokumenty nebo příkazy…" aria-label="Hledat" />
        <ul role="listbox">
          {all.length === 0 && <li className="empty small">Nic nenalezeno.</li>}
          {all.map((h, k) => {
            const head = h.group !== lastGroup ? <li className="group" aria-hidden>{h.group}</li> : null;
            lastGroup = h.group;
            return [head, <li key={h.href + k}><button className={k === i ? 'on' : ''} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => onGo(h.href)}>{h.label}{h.meta && <small>{h.meta}</small>}</button></li>];
          })}
        </ul>
      </div>
    </div>
  );
}
