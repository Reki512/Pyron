import { NextResponse } from 'next/server';
import { clearSession } from '@/lib/auth';
import { sameOrigin } from '@/lib/http';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Neplatný původ požadavku' }, { status: 403 });
  await clearSession();
  return new NextResponse(null, { status: 303, headers: { Location: '/prihlaseni' } });
}
