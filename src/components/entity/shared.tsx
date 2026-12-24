import { FileText } from 'lucide-react';
import type { Tx } from '@/lib/db';
import type { OrgCtx } from '@/lib/org';
import { fileUrl } from '@/lib/storage';
import { isSupabase } from '@/lib/config';
import { fmtBytes, fmtDateTime } from '@/lib/format';
import { deleteAttachmentAction, deleteCommentAction } from '@/lib/actions/entity';
import { ConfirmButton } from '../confirm';
import { Badge } from '../page';
import { AttachmentForm, CommentForm } from './parts';

export type Att = { id: string; kind: string; caption: string | null; file_name: string; mime_type: string; size_bytes: number; internal: boolean; created_at: string; by: string | null; url: string | null; dl: string | null };
export type Com = { id: string; body: string; internal: boolean; created_by: string; created_at: string; by: string | null };
/** Načte přílohy s krátkodobými odkazy (až po kontrole RLS). */
export async function loadAttachments(tx: Tx, entity: string, id: string): Promise<Att[]> {
  const r = (await tx.query('select a.*, coalesce(p.full_name,p.email) by from attachments a left join profiles p on p.id=a.created_by where a.entity=$1 and a.record_id=$2 order by a.created_at desc limit 200', [entity, id])).rows;
  return Promise.all(r.map(async (a) => ({ ...a, url: /^image\/(png|jpeg|webp)$/.test(a.mime_type) || a.mime_type === 'application/pdf' ? await fileUrl(a) : null, dl: await fileUrl(a, { download: true }) })));
}
export async function loadComments(tx: Tx, entity: string, id: string): Promise<Com[]> { return (await tx.query('select c.*, coalesce(p.full_name,p.email) by from comments c left join profiles p on p.id=c.created_by where c.entity=$1 and c.record_id=$2 order by c.created_at limit 500', [entity, id])).rows; }

export function Attachments({ list, entity, id, write, ctx, path, kinds, title = 'Fotografie a soubory' }: { list: Att[]; entity: string; id: string; write: boolean; ctx: OrgCtx; path: string; kinds?: { v: string; l: string }[]; title?: string }) {
  const imgs = list.filter((a) => a.mime_type.startsWith('image/') && a.url), rest = list.filter((a) => !imgs.includes(a));
  const del = (a: Att) => write && !ctx.clientScope && <ConfirmButton action={deleteAttachmentAction} fields={{ id: a.id, path }} label="×" title="Smazat soubor?" text={a.file_name} confirmLabel="Smazat" className="btn icon sm ghost" />;
  return <section className="card"><div className="card-head"><h2>{title}</h2><span className="meta">{list.length || ''}</span></div>
    {!list.length && <p className="small muted" style={{ marginTop: 0 }}>Zatím žádné soubory.</p>}
    {imgs.length > 0 && <div className="thumbs">{imgs.map((a) => <figure key={a.id}><a href={a.url!} target="_blank" rel="noopener noreferrer"><img src={a.url!} alt={a.caption || a.file_name} loading="lazy" /></a><figcaption><span>{a.caption || a.file_name}{a.internal && ' · interní'}{a.kind === 'dukaz' && ' · důkaz odstranění'}</span>{del(a)}</figcaption></figure>)}</div>}
    {rest.length > 0 && <ul className="timeline">{rest.map((a) => <li key={a.id}><FileText size={16} /><span><a href={a.url || a.dl || '#'} target="_blank" rel="noopener noreferrer">{a.caption || a.file_name}</a><br /><span className="small muted">{a.file_name} · {fmtBytes(a.size_bytes)} · {a.by || '—'} · {fmtDateTime(a.created_at)}{a.internal && ' · interní'}</span></span>{del(a) || <span />}</li>)}</ul>}
    {write && <details style={{ marginTop: 10 }}><summary className="btn sm">Přidat soubor</summary><div style={{ marginTop: 12 }}><AttachmentForm entity={entity} id={id} direct={isSupabase()} scoped={!!ctx.clientScope} kinds={kinds} /></div></details>}</section>;
}
export function Comments({ list, entity, id, ctx, path, title = 'Komunikace', clientVisible }: { list: Com[]; entity: string; id: string; ctx: OrgCtx; path: string; title?: string; clientVisible?: boolean }) {
  return <section className="card"><div className="card-head"><h2>{title}</h2><span className="meta">{list.length || ''}</span></div>
    <div className="stack" style={{ marginBottom: 12 }}>{list.map((c) => <div key={c.id} className={'msg' + (c.created_by === ctx.user.id ? ' me' : '')}><div className="row small muted" style={{ gap: 6 }}><b style={{ color: 'var(--ink)' }}>{c.by || 'Uživatel'}</b>{fmtDateTime(c.created_at)}{!ctx.clientScope && <Badge tone={c.internal ? '' : 'info'}>{c.internal ? 'interní' : 'vidí klient'}</Badge>}<span className="grow" />{c.created_by === ctx.user.id && <ConfirmButton action={deleteCommentAction} fields={{ id: c.id, path }} label="×" title="Smazat zprávu?" text="Zpráva bude odstraněna." confirmLabel="Smazat" className="btn icon sm ghost" />}</div><div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div></div>)}</div>
    <CommentForm entity={entity} id={id} scoped={!!ctx.clientScope} clientVisible={clientVisible} /></section>;
}
