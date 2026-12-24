'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Camera, Paperclip } from 'lucide-react';
import { ActionForm, Field, Input, Select, Submit, Textarea } from '../form';
import { addAttachmentAction, addCommentAction } from '@/lib/actions/entity';
import { directUpload } from '../direct-upload';
import type { FormState } from '@/lib/actions/auth';

export function CommentForm({ entity, id, scoped, clientVisible }: { entity: string; id: string; scoped: boolean; clientVisible?: boolean }) {
  const path = usePathname();
  return <ActionForm action={addCommentAction} resetOnOk><input type="hidden" name="entity" value={entity} /><input type="hidden" name="id" value={id} /><input type="hidden" name="path" value={path} />
    <Field label="Nová zpráva" name="body"><Textarea name="body" rows={2} /></Field><div className="form-actions" style={{ alignItems: 'center' }}>{!scoped && <label className="check small" style={{ marginRight: 'auto' }}><input type="checkbox" name="visible" value="1" defaultChecked={clientVisible} />Viditelné pro klienta</label>}<Submit className="btn sm primary" pendingText="Odesílám…">Odeslat</Submit></div></ActionForm>;
}
export function AttachmentForm({ entity, id, direct, scoped, kinds }: { entity: string; id: string; direct: boolean; scoped: boolean; kinds?: { v: string; l: string }[] }) {
  const path = usePathname(); const [cam, setCam] = useState(false);
  return <ActionForm action={addAttachmentAction} resetOnOk transform={async (fd) => { const f = await shrink(fd); return direct ? directUpload(f) : f; }}><input type="hidden" name="entity" value={entity} /><input type="hidden" name="id" value={id} /><input type="hidden" name="path" value={path} />
    <div className="row" style={{ gap: 6 }}><button type="button" className={'btn sm' + (cam ? '' : ' primary')} onClick={() => setCam(false)}><Paperclip />Soubor</button><button type="button" className={'btn sm' + (cam ? ' primary' : '')} onClick={() => setCam(true)}><Camera />Vyfotit</button></div>
    <Field label={cam ? 'Fotografie' : 'Soubor'} name="file"><Input key={String(cam)} name="file" type="file" {...(cam ? { accept: 'image/*', capture: 'environment' as const } : {})} /></Field><Field label="Popis" name="caption"><Input name="caption" maxLength={500} /></Field>
    {kinds && <Field label="Druh" name="kind"><Select name="kind">{kinds.map((k) => <option key={k.v} value={k.v}>{k.l}</option>)}</Select></Field>}
    <div className="form-actions" style={{ alignItems: 'center' }}>{!scoped && <label className="check small" style={{ marginRight: 'auto' }}><input type="checkbox" name="internal" value="1" />Jen interní</label>}<Submit className="btn sm primary" pendingText="Nahrávám…">Přidat</Submit></div></ActionForm>;
}
/** Velké fotografie z telefonu se před nahráním zmenší (nejdelší strana 2000 px, JPEG). Ostatní soubory beze změny. */
export async function shrink(fd: FormData): Promise<FormData> {
  const f = fd.get('file'); if (!(f instanceof File) || !/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || f.size < 1_500_000) return fd;
  try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); const s = Math.min(1, 2000 / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85)); if (out && out.size < f.size) fd.set('file', new File([out], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })); } catch { /* prohlížeč formát neumí, nahraje se originál */ }
  return fd;
}
/** Jednoduchý formulář pro pomocné záznamy (servis, platba, hodiny…). */
export function MiniForm({ action, fields, hidden, submit, cols = 2 }: { action: (s: FormState, fd: FormData) => Promise<FormState>; hidden: Record<string, string>; submit: string; cols?: 2 | 3; fields: { k: string; l: string; t?: 'text' | 'date' | 'long' | 'select' | 'num'; o?: { v: string; l: string }[]; def?: string; req?: boolean; help?: string }[] }) {
  return <ActionForm action={action} resetOnOk>{Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<div className={cols === 3 ? 'cols3' : 'cols'}>{fields.map((f) => <div key={f.k} style={f.t === 'long' ? { gridColumn: '1 / -1' } : undefined}><Field label={f.l} name={f.k} required={f.req} help={f.help}>{f.t === 'select' ? <Select name={f.k} defaultValue={f.def}>{f.o!.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select> : f.t === 'long' ? <Textarea name={f.k} rows={2} defaultValue={f.def} /> : <Input name={f.k} type={f.t === 'date' ? 'date' : 'text'} inputMode={f.t === 'num' ? 'decimal' : undefined} defaultValue={f.def} />}</Field></div>)}</div><div className="form-actions"><Submit className="btn sm primary">{submit}</Submit></div></ActionForm>;
}
