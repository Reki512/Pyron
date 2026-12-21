import { NextResponse, type NextRequest } from 'next/server';
// Rychlé přesměrování nepřihlášených. Skutečné ověření relace probíhá na serveru (getSession) a v DB (RLS).
const PUBLIC = ['/prihlaseni', '/registrace', '/api/files', '/api/auth/'];
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!req.cookies.get('pyron_session')) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Nepřihlášeno' }, { status: 401 });
    return NextResponse.redirect(new URL('/prihlaseni', req.url));
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/|fonts/|brand/|legacy/|favicon).*)'] };
