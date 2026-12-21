// Aplikuje migrace na databázi. Lokálně nejdřív shim napodobující Supabase (db/local).
// Použití: DATABASE_ADMIN_URL=postgres://... node scripts/migrate.mjs [--local]
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const url = process.env.DATABASE_ADMIN_URL || 'postgres://postgres@127.0.0.1:54322/pyron';
const local = process.argv.includes('--local') || /127\.0\.0\.1|localhost/.test(url);
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query('create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())');
const done = new Set((await client.query('select name from public.schema_migrations')).rows.map(r => r.name));
const files = [];
if (local) for (const f of fs.readdirSync('db/local').sort()) files.push(path.join('db/local', f));
for (const f of fs.readdirSync('supabase/migrations').sort()) files.push(path.join('supabase/migrations', f));
for (const f of files) {
  const name = path.basename(f);
  if (done.has(name)) continue;
  const sql = fs.readFileSync(f, 'utf8');
  try {
    await client.query('begin'); await client.query(sql);
    await client.query('insert into public.schema_migrations(name) values ($1)', [name]);
    await client.query('commit'); console.log('✓', name);
  } catch (e) { await client.query('rollback'); console.error('✗', name, e.message); process.exitCode = 1; break; }
}
await client.end();
