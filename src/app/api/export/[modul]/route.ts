import { NextResponse } from 'next/server';
import { q } from '@/lib/org';
import { bySlug, optLabel } from '@/lib/modules';
import { customFields, listRows, UUID, type Row } from '@/lib/entity';
import { listDoc, recordDoc } from '@/lib/doc/build';
import { docResponse, sheetResponse } from '@/lib/doc/respond';
import { fmtDateTime } from '@/lib/format';

/** Export seznamu (CSV, XLSX, PDF) nebo protokolu jednoho záznamu (?id=…, PDF/DOCX). Data filtruje RLS. */
export async function GET(req: Request, { params }: { params: Promise<{ modul: string }> }) {
  const def = bySlug((await params).modul); if (!def) return NextResponse.json({ error: 'Neznámý modul' }, { status: 404 });
  const u = new URL(req.url).searchParams, sp = Object.fromEntries(u), fmt = u.get('format') || 'csv', id = u.get('id'), stamp = new Date().toISOString().slice(0, 10);
  if (id) { if (!UUID.test(id)) return NextResponse.json({ error: 'Neplatný záznam' }, { status: 400 }); const d = await q(async (tx, ctx) => ctx.can(def.perm + '.read') ? recordDoc(tx, ctx, def, id) : null); if (!d) return NextResponse.json({ error: 'Záznam nebyl nalezen' }, { status: 404 }); return docResponse(d, fmt === 'docx' ? 'docx' : 'pdf', d.meta.code || d.meta.title, u.get('nahled') === '1'); }
  const r = await q(async (tx, ctx) => { if (!ctx.can(def.perm + '.read')) return null; if (fmt === 'pdf') return { doc: await listDoc(tx, ctx, def, sp) }; const { rows } = await listRows(tx, ctx, def, sp, { limit: 50000, all: true }); return { rows, cf: await customFields(tx, ctx.org.id, def) }; });
  if (!r) return NextResponse.json({ error: 'Chybí oprávnění' }, { status: 403 }); if ('doc' in r && r.doc) return docResponse(r.doc, 'pdf', `pyron-${def.slug}-${stamp}`);
  const ids = new Set((u.get('ids') || '').split(',').filter((x) => UUID.test(x))); const rows = (r.rows as Row[]).filter((x) => !ids.size || ids.has(x.id)); const fs = def.fields.filter((f) => !['body', 'tplitems', 'items'].includes(f.t) && !(def.code && f.k === 'code')); const st = def.status && !fs.some((f) => f.k === def.status!.k); const cf = r.cf || [];
  const val = (x: Row, k: string, t: string, o?: Parameters<typeof optLabel>[0]) => { const v = x[k]; if (t === 'ref') return x[k + '__l']; if (v == null) return null; if (t === 'select') return optLabel(o, v); if (t === 'datetime') return fmtDateTime(v); if (['int', 'num', 'money'].includes(t)) return Number(v); if (t === 'bool') return v ? 'ano' : 'ne'; return typeof v === 'object' ? JSON.stringify(v) : String(v); };
  return sheetResponse({ name: def.title, heads: [...(def.code ? ['Číslo'] : []), ...fs.map((f) => f.l), ...(st ? ['Stav'] : []), ...cf.map((c) => c.label)], rows: rows.map((x) => [...(def.code ? [x.code] : []), ...fs.map((f) => val(x, f.k, f.t, f.o)), ...(st ? [optLabel(def.status!.o, x[def.status!.k])] : []), ...cf.map((c) => { const v = x.custom?.[c.key]; return v == null ? null : typeof v === 'boolean' ? (v ? 'ano' : 'ne') : v; })]) }, fmt, `pyron-${def.slug}-${stamp}`);
}
