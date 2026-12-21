import { NextResponse } from 'next/server';
import { appPoolForHealth } from '@/lib/db';
import { isSupabase } from '@/lib/config';

/** Stav služby: dostupnost databáze. Nevrací žádná data ani podrobnosti o konfiguraci. */
export async function GET() {
  const t = Date.now();
  try {
    await appPoolForHealth().query('select 1');
    return NextResponse.json({ ok: true, db: 'ok', ms: Date.now() - t, mode: isSupabase() ? 'supabase' : 'local' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[health]', (e as Error).message);
    return NextResponse.json({ ok: false, db: 'error', code: (e as { code?: string }).code || null }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
