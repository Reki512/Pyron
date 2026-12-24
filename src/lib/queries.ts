import 'server-only';
import type { Tx } from './db';
import { DOC_CATEGORIES } from './format';
/** Kategorie dokumentů včetně vlastních kategorií organizace. */
export async function docCats(tx: Tx, org: string): Promise<Record<string, string>> { return { ...DOC_CATEGORIES, ...Object.fromEntries((await tx.query('select key, name from document_categories where organization_id=$1 order by name', [org])).rows.map((x) => [x.key, x.name])) }; }
export async function siteOptions(tx: Tx, org: string) {
  return (await tx.query(`select s.id, s.name, c.name client, s.client_id from sites s join clients c on c.id=s.client_id
    where s.organization_id=$1 and s.archived_at is null and c.archived_at is null order by c.name, s.name`, [org])).rows as { id: string; name: string; client: string; client_id: string }[];
}
export async function docOptions(tx: Tx, org: string) {
  const buildings = (await tx.query(`select b.id, b.name, c.name client from buildings b join clients c on c.id=b.client_id where b.organization_id=$1 and b.archived_at is null order by c.name, b.name`, [org])).rows;
  const clients = (await tx.query('select id, name from clients where organization_id=$1 and archived_at is null order by name', [org])).rows;
  return { buildings, clients, cats: await docCats(tx, org) } as { cats: Record<string, string>; buildings: { id: string; name: string; client: string }[]; clients: { id: string; name: string }[] };
}
