/** Konfigurace prostředí. Supabase režim se zapne vyplněním SUPABASE_URL a SUPABASE_ANON_KEY. */
export const SUPA = {
  url: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
  anon: process.env.SUPABASE_ANON_KEY || '',
};
export const isSupabase = () => Boolean(SUPA.url && SUPA.anon);
