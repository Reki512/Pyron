import 'server-only';
import PDFDocument from 'pdfkit';
import { BOLD, REG } from '../pdf-fonts';
import { bounds, planPrims } from '../plan';
import { niceMax, PALETTE, rich, type Block, type Chart, type Doc } from './model';

const R = Buffer.from(REG, 'base64'), B = Buffer.from(BOLD, 'base64');
const INK = '#1D1D1F', MUTED = '#6E6E73', LINE = '#E3E3E8', SOFT = '#F5F5F7';

/** Vykreslí dokument do PDF (A4, česká diakritika, číslování stran, obsah). */
export async function renderPdf(doc: Doc): Promise<Buffer> {
  // Obsah potřebuje čísla stran: první průchod je zjistí, druhý je vytiskne.
  const pages = doc.blocks.some((b) => b.t === 'toc') ? (await pass(doc, null)).heads : null;
  return (await pass(doc, pages)).buf;
}
type Head = { text: string; l: number; page: number };
async function pass(doc: Doc, toc: Head[] | null): Promise<{ buf: Buffer; heads: Head[] }> {
  const m = doc.meta, color = m.org.color || '#0071E3';
  const pdf = new PDFDocument({ size: 'A4', layout: m.landscape ? 'landscape' : 'portrait', margins: { top: 64, bottom: 62, left: 54, right: 54 }, bufferPages: true, font: R as unknown as string, info: { Title: m.title, Author: m.org.name, Creator: 'PYRON' }, lang: 'cs' });
  pdf.registerFont('r', R).registerFont('b', B).font('r');
  const chunks: Buffer[] = []; pdf.on('data', (c: Buffer) => chunks.push(c)); const done = new Promise<void>((r) => pdf.on('end', () => r()));
  const X = pdf.page.margins.left, W = pdf.page.width - X - pdf.page.margins.right; const bottom = () => pdf.page.height - pdf.page.margins.bottom;
  const need = (h: number) => { if (pdf.y + h > bottom()) pdf.addPage(); };
  const heads: Head[] = []; const pageNo = () => { const r = pdf.bufferedPageRange(); return r.start + r.count; };
  const text = (s: string, x: number, o: { w?: number; size?: number; color?: string; b?: boolean; align?: 'left' | 'right' | 'center' } = {}) => { pdf.font(o.b ? 'b' : 'r').fontSize(o.size || 9.5).fillColor(o.color || INK).text(s, x, pdf.y, { width: o.w || W, align: o.align || 'left', lineGap: 2 }); };

  if (m.cover) {
    pdf.rect(0, 0, pdf.page.width, 8).fill(color);
    if (m.org.logo) { try { pdf.image(m.org.logo, X, 60, { fit: [160, 60] }); } catch { /* nepodporovaný formát loga */ } } else pdf.font('b').fontSize(15).fillColor(INK).text(m.org.name, X, 72);
    pdf.y = 270; if (m.code) text(m.code, X, { size: 11, color: MUTED }); pdf.moveDown(0.3); text(m.title, X, { size: 28, b: true }); if (m.subtitle) { pdf.moveDown(0.5); text(m.subtitle, X, { size: 13, color: MUTED }); }
    pdf.y = 560; for (const [k, v] of [['Zpracoval', m.author], ['Datum', m.date], ['Stav dokumentu', m.status], ['Organizace', [m.org.name, m.org.address, m.org.ico && `IČO ${m.org.ico}`].filter(Boolean).join(', ')]] as [string, string | undefined][]) if (v) { const y = pdf.y; text(k, X, { color: MUTED, w: 120 }); pdf.y = y; text(v, X + 125, { w: W - 125 }); pdf.moveDown(0.3); }
    pdf.addPage();
  } else {
    const y0 = pdf.y; if (m.org.logo) { try { pdf.image(m.org.logo, X + W - 110, 50, { fit: [110, 40], align: 'right' }); } catch { /* nepodporovaný formát loga */ } }
    text(m.title, X, { size: 19, b: true, w: W - 120 }); if (m.subtitle) text(m.subtitle, X, { size: 10.5, color: MUTED, w: W - 120 });
    text([m.code, m.status, m.date, m.org.name].filter(Boolean).join('  ·  '), X, { size: 9, color: MUTED }); pdf.moveDown(0.6); pdf.moveTo(X, pdf.y).lineTo(X + W, pdf.y).lineWidth(1.2).strokeColor(color).stroke(); pdf.y = Math.max(pdf.y, y0) + 12;
  }

  const richP = (s: string, x = X, w = W, size = 9.5) => { const parts = rich(s); need(16); pdf.fontSize(size).fillColor(INK); parts.forEach((p, i) => { const o = { width: w, lineGap: 2.5, continued: i < parts.length - 1 }; if (i === 0) pdf.font(p.b ? 'b' : 'r').text(p.s, x, pdf.y, o); else pdf.font(p.b ? 'b' : 'r').text(p.s, o); }); pdf.x = X; };
  const table = (b: Extract<Block, { t: 'table' }>) => {
    if (b.title) { need(50); text(b.title, X, { b: true, size: 10 }); pdf.moveDown(0.3); }
    const size = b.heads.length > 8 ? 7 : b.heads.length > 6 ? 7.8 : 8.6, pad = 4; pdf.font('r').fontSize(size);
    const natural = b.heads.map((h, i) => { let w = pdf.widthOfString(h || ' ') * 1.08; for (const r of b.rows.slice(0, 80)) w = Math.max(w, pdf.widthOfString(String(r[i] ?? '')) * 1.04); return Math.min(w + 2 * pad, W * 0.45); }); const minW = b.heads.map((h) => Math.min(80, Math.max(...(h || ' ').split(' ').map((x) => pdf.widthOfString(x) * 1.1)) + 2 * pad));
    let tot = natural.reduce((a, c) => a + c, 0); let ws = natural; if (tot > W) { const over = tot - W, flex = natural.map((n, i) => Math.max(0, n - minW[i])), fs = flex.reduce((a, c) => a + c, 0) || 1; ws = natural.map((n, i) => n - over * flex[i] / fs); tot = ws.reduce((a, c) => a + c, 0); } ws = ws.map((w) => w * W / tot);
    const row = (cells: string[], head: boolean) => { pdf.font(head ? 'b' : 'r').fontSize(size); const h = Math.max(...cells.map((c, i) => pdf.heightOfString(String(c ?? '') || ' ', { width: ws[i] - 2 * pad, lineGap: 1 }))) + 2 * pad; if (pdf.y + h > bottom()) { pdf.addPage(); if (!head) row(b.heads, true); pdf.font(head ? 'b' : 'r').fontSize(size); }
      const y = pdf.y; if (head) pdf.rect(X, y, W, h).fill(SOFT); let x = X; cells.forEach((c, i) => { pdf.fillColor(head ? MUTED : INK).text(String(c ?? ''), x + pad, y + pad, { width: ws[i] - 2 * pad, align: b.num?.includes(i) ? 'right' : 'left', lineGap: 1, height: bottom() - y }); x += ws[i]; }); pdf.moveTo(X, y + h).lineTo(X + W, y + h).lineWidth(0.5).strokeColor(LINE).stroke(); pdf.x = X; pdf.y = y + h; };
    row(b.heads, true); if (!b.rows.length) { pdf.moveDown(0.4); text('Žádné záznamy.', X, { color: MUTED }); } b.rows.forEach((r) => row(r, false)); pdf.moveDown(0.8);
  };
  const chart = (c: Chart) => {
    const H = 170; need(H + 30); text(c.title, X, { b: true, size: 10 }); const y0 = pdf.y + 8, h = H - 38, x0 = X + 34, w = W - 40; const all = c.series.flatMap((s) => s.values).filter((v): v is number => v != null);
    if (!all.length) { pdf.moveDown(0.3); text('Bez dat.', X, { color: MUTED }); return; }
    if (c.kind === 'pie') { const v = c.series[0].values.map((x) => x || 0), sum = v.reduce((a, b2) => a + b2, 0) || 1; let a = -Math.PI / 2; const cx = X + 80, cy = y0 + 66, r = 60; v.forEach((x, i) => { if (!x) return; const e = a + (x / sum) * 2 * Math.PI; pdf.moveTo(cx, cy); if (x === sum) pdf.circle(cx, cy, r); else { pdf.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); const n = Math.max(2, Math.ceil((e - a) / 0.08)); for (let k = 1; k <= n; k++) { const t = a + ((e - a) * k) / n; pdf.lineTo(cx + r * Math.cos(t), cy + r * Math.sin(t)); } pdf.closePath(); } pdf.fill(PALETTE[i % PALETTE.length]); a = e; });
      c.labels.forEach((l, i) => { const y = y0 + i * 14; if (y > y0 + H - 30) return; pdf.rect(X + 170, y + 1, 8, 8).fill(PALETTE[i % PALETTE.length]); pdf.font('r').fontSize(8.5).fillColor(INK).text(`${l}: ${v[i].toLocaleString('cs-CZ')} (${Math.round(v[i] / sum * 100)} %)`, X + 184, y, { lineBreak: false }); }); pdf.x = X; pdf.y = y0 + H - 25; return; }
    const max = niceMax(Math.max(...all)), min = Math.min(0, ...all); const Y = (v: number) => y0 + h - ((v - min) / (max - min || 1)) * h; pdf.lineWidth(0.4);
    for (let i = 0; i <= 4; i++) { const v = min + ((max - min) * i) / 4; pdf.moveTo(x0, Y(v)).lineTo(x0 + w, Y(v)).strokeColor(LINE).stroke(); pdf.font('r').fontSize(7).fillColor(MUTED).text(v.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }), X, Y(v) - 4, { width: 30, align: 'right', lineBreak: false }); }
    const n = c.labels.length, bw = w / n; const every = Math.ceil(n / 14);
    if (c.kind === 'line') c.series.forEach((s, si) => { let pen = false; s.values.forEach((v, i) => { if (v == null) { pen = false; return; } const x = x0 + (n > 1 ? (w * i) / (n - 1) : w / 2); if (pen) pdf.lineTo(x, Y(v)); else pdf.moveTo(x, Y(v)); pen = true; }); pdf.lineWidth(1.4).strokeColor(s.color || PALETTE[si % PALETTE.length]).stroke(); });
    else c.series.forEach((s, si) => { const g = c.kind === 'hist' ? 0.96 : 0.7, sw = (bw * g) / c.series.length; s.values.forEach((v, i) => { if (!v) return; pdf.rect(x0 + bw * i + (bw * (1 - g)) / 2 + sw * si, Math.min(Y(v), Y(0)), Math.max(0.5, sw - 0.5), Math.abs(Y(v) - Y(0))).fill(s.color || PALETTE[si % PALETTE.length]); }); });
    c.labels.forEach((l, i) => { if (i % every) return; const x = c.kind === 'line' ? x0 + (n > 1 ? (w * i) / (n - 1) : w / 2) - bw * every / 2 : x0 + bw * i; pdf.font('r').fontSize(6.8).fillColor(MUTED).text(l, x, y0 + h + 4, { width: Math.max(22, bw * every), align: 'center', height: 18, ellipsis: true }); });
    if (c.series.length > 1) { let x = x0; c.series.forEach((s, i) => { pdf.rect(x, y0 + h + 22, 7, 7).fill(s.color || PALETTE[i % PALETTE.length]); pdf.font('r').fontSize(7.5).fillColor(INK).text(s.name, x + 10, y0 + h + 21, { lineBreak: false }); x += pdf.widthOfString(s.name) + 26; }); }
    pdf.x = X; pdf.y = y0 + H - 4;
  };
  const plan = (b: Extract<Block, { t: 'plan' }>) => { const bb = bounds(b.els); if (!bb) return; const pad = 0.6, bw = bb.x1 - bb.x0 + 2 * pad, bh = bb.y1 - bb.y0 + 2 * pad, maxH = Math.min(430, (bottom() - pdf.page.margins.top) * 0.7), s = Math.min(W / bw, maxH / bh), h = bh * s; need(h + 34); text(b.title, X, { b: true, size: 10 }); const y0 = pdf.y + 6, ox = X + (W - bw * s) / 2 - (bb.x0 - pad) * s, oy = y0 - (bb.y0 - pad) * s;
    pdf.save(); for (const p of planPrims(b.els, { states: b.states })) { if (p.k === 'text') { const fs = p.size * s; if (fs < 2.2) continue; pdf.font(p.bold ? 'b' : 'r').fontSize(fs).fillColor(p.fill || INK).fillOpacity(1); const tw = pdf.widthOfString(p.s); pdf.text(p.s, ox + p.x * s - (p.anchor === 'middle' ? tw / 2 : 0), oy + p.y * s - fs * 0.95, { lineBreak: false }); continue; }
      if (p.k === 'circle') { pdf.circle(ox + p.x * s, oy + p.y * s, p.r * s).fillOpacity(1).fill(p.fill || INK); continue; }
      p.pts.forEach(([x, y], i) => i ? pdf.lineTo(ox + x * s, oy + y * s) : pdf.moveTo(ox + x * s, oy + y * s)); if (p.k === 'poly') pdf.closePath(); if (p.dash) pdf.dash(p.dash[0] * s, { space: (p.dash[1] || p.dash[0]) * s }); else pdf.undash(); pdf.lineWidth(Math.max(0.25, (p.sw || 0) * s)).fillOpacity(p.op ?? 1); if (p.k === 'poly' && p.fill && p.stroke && p.sw) pdf.fillAndStroke(p.fill, p.stroke); else if (p.k === 'poly' && p.fill) pdf.fill(p.fill); else pdf.strokeColor(p.stroke || INK).stroke(); }
    pdf.undash().restore(); pdf.fillOpacity(1);
    // Grafické měřítko
    const unit = [1, 2, 5, 10, 20, 50].find((u) => u * s > 50) || 50; pdf.rect(X, y0 + h + 4, unit * s, 3).fill(INK); pdf.font('r').fontSize(7).fillColor(MUTED).text(`${unit} m`, X + unit * s + 4, y0 + h + 1, { lineBreak: false }); pdf.x = X; pdf.y = y0 + h + 18; };

  for (const b of doc.blocks) switch (b.t) {
    case 'h': { const size = [0, 16, 12.5, 10.5][b.l]; if (pdf.y > pdf.page.margins.top + 4) pdf.moveDown(b.l === 1 ? 1 : 0.6); need(size * 3.4); heads.push({ text: b.text, l: b.l, page: pageNo() }); text(b.text, X, { b: true, size }); pdf.moveDown(0.35); break; }
    case 'p': if (b.text.trim()) { richP(b.text); pdf.moveDown(0.5); } break;
    case 'li': for (const i of b.items) { need(14); const y = pdf.y; pdf.font('r').fontSize(9.5).fillColor(color).text('•', X + 4, y, { lineBreak: false }); pdf.y = y; richP(i, X + 16, W - 16); pdf.moveDown(0.15); } pdf.moveDown(0.4); break;
    case 'kv': for (const [k, v] of b.rows) { pdf.font('r').fontSize(9.5); const h = Math.max(pdf.heightOfString(v || '—', { width: W - 165, lineGap: 2 }), pdf.heightOfString(k, { width: 150 })) + 5; if (h < 400) need(h); const y = pdf.y; text(k, X, { w: 150, color: MUTED }); const y1 = pdf.y; pdf.y = y; text(v || '—', X + 165, { w: W - 165 }); pdf.y = Math.max(y1, pdf.y) + 3; } pdf.x = X; pdf.moveDown(0.5); break;
    case 'table': table(b); break; case 'chart': chart(b); break; case 'plan': plan(b); break;
    case 'img': if (b.data) { need(230); const y = pdf.y; try { pdf.image(b.data, X, y, { fit: [W, 210] }); pdf.y = y + 216; } catch { pdf.y = y; } if (b.caption) text(b.caption, X, { size: 8.5, color: MUTED }); pdf.moveDown(0.6); } break;
    case 'note': { pdf.font('r').fontSize(8.8); const h = pdf.heightOfString(b.text, { width: W - 24, lineGap: 2 }) + 16; need(h); const y = pdf.y; pdf.roundedRect(X, y, W, h, 6).fill(b.tone === 'warn' ? '#FFF4E0' : '#EAF3FE'); pdf.fillColor(INK).text(b.text, X + 12, y + 8, { width: W - 24, lineGap: 2 }); pdf.x = X; pdf.y = y + h + 8; break; }
    case 'br': pdf.addPage(); break;
    case 'toc': text('Obsah', X, { b: true, size: 16 }); pdf.moveDown(0.5); if (toc) for (const t of toc.filter((x) => x.l < 3)) { need(16); const y = pdf.y; text(t.text, X + (t.l - 1) * 16, { w: W - 60 - (t.l - 1) * 16, b: t.l === 1 }); const y1 = pdf.y; pdf.y = y; text(String(t.page), X, { align: 'right', color: MUTED }); pdf.y = y1 + 3; } else for (const x of doc.blocks) if (x.t === 'h' && x.l < 3) { need(16); text(x.text, X, { w: W - 60 }); pdf.y += 3; } pdf.addPage(); break;
    case 'sign': { need(100); pdf.moveDown(1); const w = W / Math.max(2, b.lines.length), y = pdf.y; b.lines.forEach((l, i) => { const x = X + i * w; if (l.svg) { pdf.save().translate(x, y).scale(0.35); try { pdf.path(l.svg).lineWidth(4).strokeColor(INK).stroke(); } catch { /* neplatná křivka */ } pdf.restore(); } pdf.moveTo(x, y + 52).lineTo(x + w - 24, y + 52).lineWidth(0.6).strokeColor(MUTED).stroke(); pdf.font('b').fontSize(9).fillColor(INK).text(l.name || ' ', x, y + 57, { width: w - 24 }); pdf.font('r').fontSize(8.5).fillColor(MUTED).text(l.label, x, y + 70, { width: w - 24 }); }); pdf.x = X; pdf.y = y + 90; break; }
  }
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) { pdf.switchToPage(i); const mb = pdf.page.margins.bottom; pdf.page.margins.bottom = 0;
    if (!(m.cover && i === 0)) { pdf.font('r').fontSize(7.8).fillColor(MUTED); const y = pdf.page.height - 38; pdf.text(m.org.footer || `${m.org.name} · vytvořeno v PYRON`, X, y, { width: W - 70, height: 10, ellipsis: true, lineBreak: false }); pdf.text(`${i + 1} / ${range.count}`, X, y, { width: W, align: 'right', lineBreak: false }); }
    if (m.draft) { pdf.save(); pdf.rotate(-45, { origin: [pdf.page.width / 2, pdf.page.height / 2] }); pdf.font('b').fontSize(84).fillColor('#1D1D1F').fillOpacity(0.05).text('KONCEPT', 0, pdf.page.height / 2 - 50, { width: pdf.page.width, align: 'center', lineBreak: false }); pdf.restore(); pdf.fillOpacity(1); }
    pdf.page.margins.bottom = mb; }
  pdf.end(); await done; return { buf: Buffer.concat(chunks), heads };
}
