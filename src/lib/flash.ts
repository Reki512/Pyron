import 'server-only';
import { cookies } from 'next/headers';
/** Krátká zpráva zobrazená po přesměrování (toast). */
export async function flash(msg: string) {
  (await cookies()).set('pyron_flash', encodeURIComponent(msg), { path: '/', maxAge: 30, sameSite: 'lax' });
}
