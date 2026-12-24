import 'server-only';
import { NextResponse } from 'next/server';
import { sanitizeFileName } from '../storage';
import { renderPdf } from './pdf';
import { makeXlsx, renderDocx, type Sheet } from './office';
import type { Doc } from './model';
const file = (b: Buffer | string, mime: string, name: string, inline = false) => new NextResponse(typeof b === 'string' ? b : new Uint8Array(b), { headers: { 'Content-Type': mime, 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${sanitizeFileName(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export const csvOf = (s: Sheet) => { const esc = (v: unknown) => { if (v == null) return ''; let x = typeof v === 'number' ? String(v).replace('.', ',') : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[";\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }; return '\uFEFF' + [s.heads, ...s.rows].map((r) => r.map(esc).join(';')).join('\r\n'); };
export async function docResponse(doc: Doc, fmt: string, name: string, inline = false) {
  if (fmt === 'docx') return file(renderDocx(doc), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name + '.docx');
  if (fmt === 'xlsx' || fmt === 'csv') { const sheets: Sheet[] = doc.blocks.flatMap((b, i) => { const prev = doc.blocks.slice(0, i).reverse().find((x) => x.t === 'h'); const h = prev?.t === 'h' ? prev.text : ''; return b.t === 'table' ? [{ name: b.title || h || 'Tabulka', heads: b.heads, rows: b.rows }] : b.t === 'chart' ? [{ name: b.title, heads: ['', ...b.series.map((s) => s.name)], rows: b.labels.map((l, k) => [l, ...b.series.map((s) => s.values[k])]) }] : []; }); if (!sheets.length) sheets.push({ name: 'Report', heads: ['Bez tabulkových dat'], rows: [] }); return fmt === 'xlsx' ? file(makeXlsx(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name + '.xlsx') : file(sheets.map((s) => csvOf({ ...s, heads: s.heads })).join('\r\n\r\n').replace(/(?!^)\uFEFF/g, ''), 'text/csv; charset=utf-8', name + '.csv'); }
  return file(await renderPdf(doc), 'application/pdf', name + '.pdf', inline);
}
export const sheetResponse = (s: Sheet, fmt: string, name: string) => fmt === 'xlsx' ? file(makeXlsx([s]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name + '.xlsx') : file(csvOf(s), 'text/csv; charset=utf-8', name + '.csv');
export { file as fileResponse };
