'use client';
import { useEffect, useState } from 'react';

type T = { id: number; text: string; kind?: 'bad' };
let push: ((t: T) => void) | null = null;
const queue: T[] = [];
let n = 0;

/** Zobrazí krátké oznámení (toast). */
export function toast(text: string, kind?: 'bad') {
  const t = { id: ++n, text, kind };
  if (push) push(t); else queue.push(t);
}

export function Toaster({ flash }: { flash?: string | null }) {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    push = (t) => { setItems((x) => [...x, t]); setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 4200); };
    queue.splice(0).forEach((t) => push!(t));
    if (flash) { toast(flash); document.cookie = 'pyron_flash=; Max-Age=0; path=/'; }
    return () => { push = null; };
  }, [flash]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className={'toast ' + (t.kind || '')}>{t.text}</div>)}
    </div>
  );
}
