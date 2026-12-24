import { NextResponse, type NextRequest } from 'next/server';

// Rychlé přesměrování nepřihlášených a obnova tokenu Supabase Auth.
// Skutečné ověření relace probíhá na serveru (getSession) a v databázi (RLS).
const PUBLIC = ['/prihlaseni', '/registrace', '/api/files', '/api/auth/', '/api/health', '/overeni/', '/zapomenute-heslo', '/nove-heslo', '/api/kalendar/', '/api/worker/', '/api/ingest', '/api/cron', '/manifest', '/offline'];
const SUPA_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPA_ANON = process.env.SUPABASE_ANON_KEY || '';
const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production';

function expSoon(token: string) {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof p.exp !== 'number' || p.exp * 1000 < Date.now() + 60_000;
  } catch { return true; }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  let at = req.cookies.get('pyron_session')?.value;
  const rt = req.cookies.get('pyron_refresh')?.value;
  let refreshed: { access_token: string; refresh_token: string } | null = null;
  if (SUPA_URL && rt && (!at || expSoon(at))) {
    try {
      const r = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: rt }) });
      if (r.ok) { refreshed = await r.json(); at = refreshed!.access_token; req.cookies.set('pyron_session', at); req.cookies.set('pyron_refresh', refreshed!.refresh_token); }
      else { at = undefined; }
    } catch { /* síťová chyba: necháme dojít na server */ }
  }
  let res: NextResponse;
  if (!at && !PUBLIC.some((p) => pathname.startsWith(p))) {
    res = pathname.startsWith('/api/') ? NextResponse.json({ error: 'Nepřihlášeno' }, { status: 401 }) : NextResponse.redirect(new URL('/prihlaseni', req.url));
  } else {
    res = NextResponse.next({ request: req });
  }
  if (refreshed) {
    res.cookies.set('pyron_session', refreshed.access_token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 24 * 30 });
    res.cookies.set('pyron_refresh', refreshed.refresh_token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 24 * 30 });
  }
  return res;
}
export const config = { matcher: ['/((?!_next/|fonts/|brand/|legacy/|sim/|icons/|vendor/|sw.js|manifest.webmanifest|favicon).*)'] };
