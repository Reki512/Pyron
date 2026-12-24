import 'server-only';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { appPoolForHealth } from './db';
export const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const bearer = (req: Request) => { const m = /^Bearer\s+(\S{20,200})$/.exec(req.headers.get('authorization') || ''); return m ? sha(m[1]) : null; };
/** Volání databázové funkce pro stroje. Přístup ověřuje sama funkce podle otisku tokenu. */
export async function rpc<T = unknown>(sql: string, args: unknown[]): Promise<{ v: T } | NextResponse> { try { return { v: (await appPoolForHealth().query(sql, args)).rows[0]?.r as T }; } catch (e) { const c = (e as { code?: string }).code; const m = (e as Error).message; return c === '42501' ? NextResponse.json({ error: m }, { status: 401 }) : c === '22023' || c === '22P02' || c === '23514' || c === '22007' ? NextResponse.json({ error: m }, { status: 400 }) : (console.error('[machine]', c, m), NextResponse.json({ error: 'Chyba serveru' }, { status: 500 })); } }
export async function limited(req: Request, key: string, max: number, sec: number) { const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'; const r = await rpc<boolean>('select rate_hit($1,$2,$3) r', [`${key}|${ip}`, max, sec]); return r instanceof NextResponse ? r : r.v ? null : NextResponse.json({ error: 'Příliš mnoho požadavků' }, { status: 429 }); }
