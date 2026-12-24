// Plánovaná funkce Netlify: třikrát denně odešle e-mailová oznámení (připomínky termínů počítá databáze sama každou hodinu).
export default async () => { const url = process.env.URL, s = process.env.CRON_SECRET; if (!url || !s) return; const r = await fetch(`${url}/api/cron`, { method: 'POST', headers: { Authorization: `Bearer ${s}` } }); console.log('cron', r.status, await r.text()); };
export const config = { schedule: '7 5,11,17 * * *' };
