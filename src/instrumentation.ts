/** Monitoring: neošetřené chyby serveru se zapíší do databáze (Správa platformy → Chyby aplikace). */
export async function onRequestError(err: unknown, req: { path: string }) { if (process.env.NEXT_RUNTIME === 'nodejs') { const { logServerError } = await import('./lib/log-node'); await logServerError(err, req.path); } }
