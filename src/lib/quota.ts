import 'server-only';
import type { Tx } from './db';
/** Volné místo v databázi. Výchozí mez odpovídá bezplatnému tarifu Supabase (500 MB); vyšší nastaví DB_LIMIT_MB. */
export async function dbRoom(tx: Tx) { const limit = Number(process.env.DB_LIMIT_MB) || 500, used = Number((await tx.query('select pg_database_size(current_database()) / 1048576.0 mb')).rows[0].mb); return { limit, used, left: limit - used }; }
export const FILES_LIMIT_MB = () => Number(process.env.FILES_LIMIT_MB) || 1024;
