import 'server-only';
import pg from 'pg';

// Numeric/bigint vracet jako čísla (rozměry, plochy, velikosti souborů jsou v bezpečném rozsahu).
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(1082, (v) => v); // date jako 'YYYY-MM-DD'

const g = globalThis as unknown as { __pyronPool?: pg.Pool; __pyronAdmin?: pg.Pool };

export function appPoolForHealth() { return appPool(); }

/** Pool aplikační role (bez vlastních práv – vše běží pod rolí authenticated + RLS). */
function appPool() {
  if (!g.__pyronPool) g.__pyronPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DATABASE_POOL_MAX || 10),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    // Supabase pooler: šifrované spojení (certifikát Supabase CA není ve výchozím úložišti Node.js)
    ssl: process.env.DATABASE_SSL === 'require' ? { rejectUnauthorized: false } : undefined,
  });
  return g.__pyronPool;
}
/** Privilegovaný pool – POUZE pro autentizaci (auth.users). Nikdy pro data organizací. */
export function authPool() {
  if (!g.__pyronAdmin) g.__pyronAdmin = new pg.Pool({ connectionString: process.env.DATABASE_ADMIN_URL, max: 4 });
  return g.__pyronAdmin;
}

export type Tx = pg.PoolClient;

/**
 * Spustí práci v transakci jménem uživatele. Nastaví roli authenticated a request.jwt.claims,
 * takže každá operace podléhá RLS politikám v databázi (stejný model jako Supabase/PostgREST).
 */
export async function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>, opts?: { reason?: string }): Promise<T> {
  const c = await appPool().connect();
  try {
    if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Neplatné ID uživatele');
    // Začátek transakce, nastavení identity a role v JEDNOM dotazu (jedna cesta k databázi místo čtyř).
    const claims = c.escapeLiteral(JSON.stringify({ sub: userId, role: 'authenticated' }));
    const reason = opts?.reason ? `select set_config('pyron.change_reason', ${c.escapeLiteral(opts.reason.slice(0, 500))}, true);` : '';
    await c.query(`begin; select set_config('request.jwt.claims', ${claims}, true); ${reason} set local role authenticated;`);
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Převede chybu databáze na srozumitelnou hlášku pro uživatele (bez úniku detailů). */
export function dbErrorMessage(e: unknown): string {
  const err = e as { code?: string; message?: string; constraint?: string };
  switch (err?.code) {
    case '42501': return err.message?.includes('row-level security') ? 'K této akci nemáte oprávnění.' : (err.message || 'K této akci nemáte oprávnění.');
    case '23505': return 'Záznam se stejnou hodnotou už existuje.';
    case '23503': return 'Záznam odkazuje na neexistující nebo cizí položku.';
    case '23514': return 'Některá hodnota je mimo povolený rozsah.';
    case '22P02': return 'Neplatný formát hodnoty.';
    case 'P0002': return err.message || 'Záznam nebyl nalezen.';
    case '22023': return err.message || 'Neplatná hodnota.';
    default:
      console.error('[db]', err?.code, err?.message);
      return 'Operaci se nepodařilo dokončit. Zkuste to prosím znovu.';
  }
}
