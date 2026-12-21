import 'server-only';
/** Ochrana proti CSRF pro formulářové route handlery: požadavek musí přijít ze stejného původu. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}
