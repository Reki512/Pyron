import { notFound } from 'next/navigation';
import { q } from '@/lib/org';
import { ConfirmButton } from '@/components/confirm';
import { purgeTrashAction } from '@/lib/actions/settings';
export const metadata = { title: 'Data a zálohy' };
export default async function Page() { const d = await q(async (tx, c) => c.can('org.manage') ? (await tx.query('select retention_days r, (select count(*)::int from documents where organization_id=$1 and deleted_at is not null) t, (select count(*)::int from documents where organization_id=$1 and deleted_at < now() - make_interval(days => retention_days)) old from organizations where id=$1', [c.org.id])).rows[0] : null); if (!d) notFound();
  return <div className="grid g2"><section className="card"><h2>Úplný export dat</h2><p className="small muted">Stáhne ZIP se všemi evidencemi organizace (JSON a CSV) a seznamem souborů. Hodí se jako záloha i pro přechod jinam. Samotné soubory stáhnete v Dokumentech tlačítkem Stáhnout vybrané.</p><a className="btn primary" href="/api/export/organizace">Stáhnout export</a></section>
    <section className="card"><h2>Koš a uchovávání dat</h2><p className="small muted">V koši je {d.t} dokumentů.{d.r ? ` Déle než ${d.r} dnů: ${d.old}.` : ' Doba uchovávání není nastavená, nastavíte ji v údajích organizace.'}</p>{d.r && d.old > 0 && <ConfirmButton action={purgeTrashAction} fields={{}} label="Trvale smazat staré dokumenty" title={`Trvale smazat ${d.old} dokumentů?`} text="Dokumenty i jejich soubory se odstraní a nepůjdou obnovit." confirmLabel="Trvale smazat" className="btn danger" />}</section></div>; }
