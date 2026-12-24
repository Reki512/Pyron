import { pieColor, rich, type Block, type Chart, type Doc } from '@/lib/doc/model';
import { planSvg } from '@/lib/plan';
import { AxisChart } from './axis-chart';

const Rich = ({ s }: { s: string }) => <>{rich(s).map((r, i) => r.b ? <b key={i}>{r.s}</b> : <span key={i}>{r.s}</span>)}</>;
/** Graf v SVG – stejná data jako v PDF. */
export function ChartSvg({ c, h = 190, narrow }: { c: Omit<Chart, 't'>; h?: number; narrow?: boolean }) {
  const all = c.series.flatMap((s) => s.values).filter((v): v is number => v != null); if (!all.length || (c.kind !== 'line' && all.every((v) => !v))) return <p className="small muted">Bez dat.</p>;
  if (c.kind === 'pie') { const v = c.series[0].values.map((x) => x || 0), sum = v.reduce((a, b) => a + b, 0) || 1; let a = -Math.PI / 2; return <div className="row" style={{ gap: 20 }}><svg viewBox="-60 -60 120 120" width="150" height="150" role="img" aria-label={c.title}>{v.map((x, i) => { if (!x) return null; if (x === sum) return <circle key={i} r="55" fill={pieColor(c.labels[i], i)} />; const e = a + (x / sum) * 2 * Math.PI, d = `M0 0L${55 * Math.cos(a)} ${55 * Math.sin(a)}A55 55 0 ${e - a > Math.PI ? 1 : 0} 1 ${55 * Math.cos(e)} ${55 * Math.sin(e)}Z`; a = e; return <path key={i} d={d} fill={pieColor(c.labels[i], i)} stroke="var(--surface)" strokeWidth="1"><title>{`${c.labels[i]}: ${x}`}</title></path>; })}</svg><ul className="legend">{c.labels.map((l, i) => <li key={i}><i style={{ background: pieColor(c.labels[i], i) }} />{l} <b>{v[i].toLocaleString('cs-CZ')}</b> <span className="dim">({Math.round(v[i] / sum * 100)} %)</span></li>)}</ul></div>; }
  return <AxisChart c={c} h={h} narrow={narrow} />;
}
export function PlanSvg({ els, states, hidden }: { els: Parameters<typeof planSvg>[0]; states?: Record<string, string>; hidden?: Set<string> }) { return <div className="plan-paper" dangerouslySetInnerHTML={{ __html: planSvg(els, { states, hidden }) }} />; }

function B({ b }: { b: Block }) {
  switch (b.t) {
    case 'h': return b.l === 1 ? <h2 className="dh1">{b.text}</h2> : b.l === 2 ? <h3 className="dh2">{b.text}</h3> : <h4>{b.text}</h4>; case 'p': return <p style={{ whiteSpace: 'pre-wrap' }}><Rich s={b.text} /></p>; case 'li': return <ul>{b.items.map((i, k) => <li key={k}><Rich s={i} /></li>)}</ul>;
    case 'kv': return <dl className="kv">{b.rows.map(([k, v], i) => [<dt key={'a' + i}>{k}</dt>, <dd key={'b' + i} style={{ whiteSpace: 'pre-wrap' }}>{v || '—'}</dd>])}</dl>;
    case 'table': return <div>{b.title && <h4 style={{ marginBottom: 6 }}>{b.title}</h4>}{b.rows.length ? <div className="table-wrap"><table className="table"><thead><tr>{b.heads.map((h, i) => <th key={i} className={b.num?.includes(i) ? 'num' : ''}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} className={b.num?.includes(k) ? 'num' : ''}>{c}</td>)}</tr>)}</tbody></table></div> : <p className="small muted">Žádné záznamy.</p>}</div>;
    case 'chart': return <figure><figcaption>{b.title}</figcaption><ChartSvg c={b} /></figure>; case 'plan': return <figure><figcaption>{b.title}</figcaption><PlanSvg els={b.els} states={b.states} /></figure>;
    case 'img': return b.url ? <figure><img src={b.url} alt={b.caption || ''} style={{ maxWidth: '100%', maxHeight: 420, borderRadius: 10 }} />{b.caption && <figcaption>{b.caption}</figcaption>}</figure> : null;
    case 'note': return <p className={'notice ' + (b.tone || '')} style={{ whiteSpace: 'pre-wrap' }}>{b.text}</p>; case 'br': return <hr className="pagebreak" />; case 'toc': return <p className="small muted">Obsah dokumentu s čísly stran se vytvoří v PDF a DOCX.</p>;
    case 'sign': return <div className="row signs">{b.lines.map((l, i) => <div key={i}>{l.svg ? <svg viewBox="0 0 500 160" height="56"><path d={l.svg} fill="none" stroke="currentColor" strokeWidth="4" /></svg> : <div style={{ height: 56 }} />}<b>{l.name || ' '}</b><span className="small muted">{l.label}</span></div>)}</div>;
  }
}
export function DocView({ doc }: { doc: Doc }) { return <article className="paper"><header><h1>{doc.meta.title}</h1><div className="muted">{[doc.meta.subtitle, doc.meta.code, doc.meta.status, doc.meta.date].filter(Boolean).join(' · ')}</div></header>{doc.blocks.map((b, i) => <B key={i} b={b} />)}</article>; }
