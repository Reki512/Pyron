import { redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { OrgForm } from '@/components/settings-forms';
import { Attachments, loadAttachments } from '@/components/entity/shared';
import { setLogoAction } from '@/lib/actions/settings';
export const metadata = { title: 'Nastavení' };
export default async function Page() { const d = await q(async (tx, ctx) => ctx.clientScope ? null : ({ o: (await tx.query('select * from organizations where id=$1', [ctx.org.id])).rows[0], ctx, att: await loadAttachments(tx, 'organizations', ctx.org.id) })); if (!d) redirect('/nastaveni/profil'); const m = d.ctx.can('org.manage'); const imgs = d.att.filter((a) => /png|jpeg/.test(a.mime_type) && a.url);
  return <div className="grid g3"><section className="card span2"><h2 style={{ marginBottom: 14 }}>Údaje organizace</h2><OrgForm o={d.o} disabled={!m} />{!m && <p className="small muted">Údaje může měnit jen role s oprávněním Správa organizace.</p>}</section>
    <div className="stack"><section className="card"><h2 style={{ marginBottom: 12 }}>Logo na dokumentech</h2>{imgs.length ? <div className="thumbs">{imgs.map((a) => <figure key={a.id}><img src={a.url!} alt={a.file_name} style={{ objectFit: 'contain' }} />{m && <form action={setLogoAction as (fd: FormData) => Promise<void>}><input type="hidden" name="id" value={a.id} /><button className={'btn sm' + (d.o.logo_attachment_id === a.id ? ' primary' : '')}>{d.o.logo_attachment_id === a.id ? 'Používá se' : 'Použít'}</button></form>}</figure>)}</div> : <p className="small muted">Nahrajte logo ve formátu PNG nebo JPG a pak ho zvolte.</p>}</section>{m && <Attachments list={d.att} entity="organizations" id={d.ctx.org.id} write ctx={d.ctx} path="/nastaveni" title="Soubory organizace" />}</div></div>; }
