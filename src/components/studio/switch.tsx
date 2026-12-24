'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
/** Přepínač budovy ve studiu. Zapamatuje si poslední budovu, aby se nemusela pokaždé vybírat znovu. */
export function BuildingSwitch({ id, base, list }: { id: string; base: string; list: { id: string; name: string }[] }) {
  const r = useRouter();
  useEffect(() => { try { document.cookie = `pyron.budova=${id}; path=/; max-age=31536000; samesite=lax`; } catch { /* bez cookies se jen nezapamatuje */ } }, [id]);
  return <select className="bsw" value={id} aria-label="Budova" title="Přepnout budovu" onChange={(e) => r.push(e.target.value === '*' ? `${base}?vyber=1` : `${base}?budova=${e.target.value}`)}>{list.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}{base !== '/studio/pozar' && base !== '/studio/evakuace' && <option value="*">Všechny budovy…</option>}</select>;
}
