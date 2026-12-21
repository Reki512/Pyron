// Testy izolace organizací a oprávnění přímo v databázi (RLS).
// Spuštění: DATABASE_ADMIN_URL=postgres://postgres@127.0.0.1:54322/pyron node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const admin = new pg.Pool({ connectionString: process.env.DATABASE_ADMIN_URL || 'postgres://postgres@127.0.0.1:54322/pyron' });
const sfx = Date.now().toString(36);
async function user(name) {
  const { rows } = await admin.query("insert into auth.users(email) values ($1) returning id", [`${name}-${sfx}@test.local`]);
  return rows[0].id;
}
async function as(uid, fn) {
  const c = await admin.connect();
  try {
    await c.query('begin');
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await c.query('set local role authenticated');
    const r = await fn(c); await c.query('commit'); return r;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
const roleId = async key => (await admin.query("select id from roles where organization_id is null and key=$1", [key])).rows[0].id;

test('izolace organizací a klientský přístup', async () => {
  const a = await user('a'), b = await user('b'), viewer = await user('v'), cli = await user('c');
  const org = await as(a, async c => (await c.query("select create_organization('Org A') id")).rows[0].id);
  const orgB = await as(b, async c => (await c.query("select create_organization('Org B') id")).rows[0].id);
  const ids = await as(a, async c => {
    const k1 = (await c.query("insert into clients(organization_id,name) values ($1,'Klient 1') returning id", [org])).rows[0].id;
    const k2 = (await c.query("insert into clients(organization_id,name) values ($1,'Klient 2') returning id", [org])).rows[0].id;
    const s1 = (await c.query("insert into sites(organization_id,client_id,name) values ($1,$2,'Areál 1') returning id", [org, k1])).rows[0].id;
    const s2 = (await c.query("insert into sites(organization_id,client_id,name) values ($1,$2,'Areál 2') returning id", [org, k2])).rows[0].id;
    const b1 = (await c.query("insert into buildings(organization_id,site_id,name) values ($1,$2,'Budova 1') returning id, client_id", [org, s1])).rows[0];
    await c.query("insert into buildings(organization_id,site_id,name) values ($1,$2,'Budova 2')", [org, s2]);
    return { k1, b1 };
  });
  assert.equal(ids.b1.client_id, ids.k1, 'budova dědí klienta z areálu');
  // B nevidí nic z A a nemůže do A zapisovat
  await as(b, async c => {
    assert.equal((await c.query('select count(*)::int n from buildings where organization_id=$1', [org])).rows[0].n, 0);
    assert.equal((await c.query('select count(*)::int n from organizations where id=$1', [org])).rows[0].n, 0);
  });
  await assert.rejects(as(b, c => c.query("insert into clients(organization_id,name) values ($1,'X')", [org])), /row-level security/);
  // B nemůže vytvořit budovu v areálu jiné organizace (složený cizí klíč)
  const siteA = (await admin.query('select id from sites where organization_id=$1 limit 1', [org])).rows[0].id;
  await assert.rejects(as(b, c => c.query("insert into buildings(organization_id,site_id,name) values ($1,$2,'X')", [orgB, siteA])), /foreign key/);
  // Viewer: čte, nezapisuje
  await as(a, async c => c.query("select add_member_by_email($1,$2,$3)", [org, `v-${sfx}@test.local`, await roleId('viewer')]));
  await as(viewer, async c => {
    assert.equal((await c.query('select count(*)::int n from buildings')).rows[0].n, 2);
    const u = await c.query("update buildings set name='hack' where organization_id=$1", [org]);
    assert.equal(u.rowCount, 0, 'viewer nesmí upravit budovu');
  });
  await assert.rejects(as(viewer, c => c.query("insert into clients(organization_id,name) values ($1,'X')", [org])), /row-level security/);
  // Klientský přístup: vidí jen budovy svého klienta
  await as(a, async c => c.query("select add_member_by_email($1,$2,$3,$4)", [org, `c-${sfx}@test.local`, await roleId('client'), ids.k1]));
  await as(cli, async c => {
    const r = await c.query('select name from buildings order by name');
    assert.deepEqual(r.rows.map(x => x.name), ['Budova 1']);
    assert.equal((await c.query('select count(*)::int n from clients')).rows[0].n, 1);
  });
  // Schválení dokumentu jen s documents.approve
  const eng = await user('e');
  await as(a, async c => c.query("select add_member_by_email($1,$2,$3)", [org, `e-${sfx}@test.local`, await roleId('engineer')]));
  const doc = await as(eng, async c => (await c.query("insert into documents(organization_id,title) values ($1,'PBŘ') returning id", [org])).rows[0].id);
  await assert.rejects(as(eng, c => c.query("update documents set status='schvaleny' where id=$1", [doc])), /documents.approve/);
  await as(a, async c => {
    await c.query("update documents set status='schvaleny' where id=$1", [doc]);
    const r = await c.query('select approved_by from documents where id=$1', [doc]);
    assert.equal(r.rows[0].approved_by, a);
  });
  // Audit: změny jsou zaznamenány s autorem
  await as(a, async c => {
    const r = await c.query("select action, actor_id from audit_logs where record_id=$1 order by id", [doc]);
    assert.ok(r.rows.length >= 2); assert.equal(r.rows.at(-1).actor_id, a);
  });
  // Bez přihlášení (anon) nic
  const c0 = await admin.connect();
  try { await c0.query('begin'); await c0.query('set local role anon'); await assert.rejects(c0.query('select * from buildings'), /permission denied/); await c0.query('rollback'); } finally { c0.release(); }
});

test.after(() => admin.end());
