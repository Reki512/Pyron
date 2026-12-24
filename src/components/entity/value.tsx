import Link from 'next/link';
import { Badge } from '../page';
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from '@/lib/format';
import { optLabel, REF_TABLE, type Field, type Level } from '@/lib/modules';
import type { Row } from '@/lib/entity';

/** Zobrazení hodnoty pole v seznamu a detailu. */
export function Value({ f, row, link = true }: { f: Field; row: Row; link?: boolean }) {
  const v = row[f.k];
  if (f.t === 'ref') { const l = row[f.k + '__l']; if (!v) return <span className="dim">—</span>; const h = REF_TABLE[f.ref!].href; return h && link ? <Link href={h(v)}>{l || 'záznam'}</Link> : <>{l || '—'}</>; }
  if (v == null || v === '') return <span className="dim">—</span>;
  switch (f.t) {
    case 'date': return <>{fmtDate(v)}</>; case 'datetime': return <>{fmtDateTime(v)}</>; case 'money': return <>{fmtMoney(v)}</>;
    case 'int': case 'num': return <>{fmtNum(v, 4)}{f.unit ? ' ' + f.unit : ''}</>; case 'bool': return <>{v ? 'Ano' : 'Ne'}</>;
    case 'select': { const o = f.o!.find((x) => x.v === v); return o?.tone !== undefined ? <Badge tone={o.tone}>{o.l}</Badge> : <>{optLabel(f.o, v)}</>; }
    case 'scale': return <ol style={{ margin: 0, paddingLeft: 18 }}>{(v as string[]).map((x, i) => <li key={i}>{x}</li>)}</ol>;
    case 'levels': return <span className="row" style={{ gap: 6 }}>{(v as Level[]).map((x) => <Badge key={x.max} tone={x.tone}>{x.label} ≤ {x.max}</Badge>)}</span>;
    default: return f.k === 'url' ? <a href={v} target="_blank" rel="noopener noreferrer">{v}</a> : <span style={{ whiteSpace: f.t === 'long' ? 'pre-wrap' : undefined }}>{String(v)}</span>;
  }
}
