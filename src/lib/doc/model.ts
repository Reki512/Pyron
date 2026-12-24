/** Formátově nezávislý dokument: vykreslí se jako HTML náhled, PDF nebo DOCX. */
import type { El } from '../plan';
export type Series = { name: string; values: (number | null)[]; color?: string };
export type Chart = { t: 'chart'; kind: 'bar' | 'line' | 'pie' | 'hist'; title: string; labels: string[]; series: Series[]; unit?: string };
export type Block =
  | { t: 'h'; l: 1 | 2 | 3; text: string } | { t: 'p'; text: string } | { t: 'li'; items: string[] } | { t: 'kv'; rows: [string, string][] }
  | { t: 'table'; heads: string[]; rows: string[][]; num?: number[]; title?: string } | Chart | { t: 'plan'; title: string; els: El[]; states?: Record<string, string> }
  | { t: 'img'; url?: string; data?: Buffer; caption?: string } | { t: 'note'; text: string; tone?: 'warn' } | { t: 'br' } | { t: 'toc' } | { t: 'sign'; lines: { label: string; name?: string; svg?: string }[] };
export type DocMeta = { title: string; subtitle?: string; code?: string; org: { name: string; address?: string | null; ico?: string | null; color?: string | null; footer?: string | null; logo?: Buffer | null }; author?: string; date?: string; status?: string; cover?: boolean; draft?: boolean; landscape?: boolean };
export type Doc = { meta: DocMeta; blocks: Block[] };
export const PALETTE = ['#E06B45', '#4A2C2E', '#C99A6B', '#A13730', '#3B7D4A', '#5C7F8E', '#9A857F', '#7B4B6A'];
/** Barva výseče: významové popisky mají pevnou barvu, ostatní jdou podle palety. */
const TONE: Record<string, string> = { Kritická: '#A3001A', Vysoká: '#C8452E', Střední: '#D99A2B', Nízká: '#9A857F', Platné: '#3B7D4A', Probíhá: '#B94A25', 'Po termínu': '#D99A2B', Prošlé: '#C8452E', Neúspěšné: '#7B4B6A' };
export const pieColor = (label: string, i: number) => TONE[label] || PALETTE[i % PALETTE.length];
/** Rozdělí text na úseky podle **tučně**. */
export const rich = (s: string) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => x.startsWith('**') && x.endsWith('**') && x.length > 4 ? { b: true, s: x.slice(2, -2) } : { b: false, s: x });
/** Horní mez osy dělitelná čtyřmi dílky; u celých čísel vyjdou celé popisky. */
export const niceMax = (m: number) => { if (m <= 0) return 4; if (Number.isInteger(m) && m <= 4000) return [4, 8, 12, 16, 20, 40, 60, 80, 100, 120, 160, 200, 400, 600, 800, 1000, 1200, 1600, 2000, 4000].find((v) => v >= m)!; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= m)!; };
