import { redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { one, type SP } from '@/lib/entity';
import { PageHead } from '@/components/page';
import { Attachments, Comments, loadAttachments, loadComments } from '@/components/entity/shared';
import { ProblemForm } from '@/components/problem-form';
import { isSupabase } from '@/lib/config';
export const metadata = { title: 'Zprávy' };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { const pr = one((await searchParams).problem) === '1'; const d = await q(async (tx, c) => c.clientScope ? { c, com: await loadComments(tx, 'clients', c.clientScope), att: await loadAttachments(tx, 'clients', c.clientScope), b: (await tx.query('select id, name from buildings where client_id=$1 and archived_at is null order by name', [c.clientScope])).rows } : null); if (!d) redirect('/prehled'); const id = d.c.clientScope!;
  return <><PageHead title={pr ? 'Nahlásit problém' : 'Zprávy'} sub={d.c.org.name} crumbs={[{ href: '/portal', label: 'Přehled' }, { label: pr ? 'Nahlásit problém' : 'Zprávy' }]} />{pr && <section className="card" style={{ marginBottom: 16, maxWidth: 720 }}><p className="muted small" style={{ marginTop: 0 }}>Popište, co se děje a kde. Můžete přidat fotku. Při požáru nebo ohrožení volejte 150 nebo 112.</p><ProblemForm client={id} buildings={d.b} direct={isSupabase()} /></section>}<div className="grid g2"><Comments list={d.com} entity="clients" id={id} ctx={d.c} path="/portal/zpravy" title="Konverzace se správcem" /><Attachments list={d.att} entity="clients" id={id} write ctx={d.c} path="/portal/zpravy" title="Sdílené soubory" /></div></>; }
