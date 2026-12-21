'use client';
import { ActionForm, Field, Input, Select, Submit, Textarea } from './form';
import { prepareUploadAction, updateDocumentAction, uploadDocumentAction, uploadVersionAction } from '@/lib/actions/documents';

/** Nahraje soubor přímo z prohlížeče do úložiště (Supabase Storage) a do formuláře vloží jen jeho údaje. */
async function directUpload(fd: FormData): Promise<FormData> {
  const f = fd.get('file');
  if (!(f instanceof File) || f.size === 0) return fd; // chybějící soubor ohlásí server
  const prep = await prepareUploadAction({ name: f.name, size: f.size, type: f.type });
  if (prep.error || !prep.url || !prep.key) throw new Error(prep.error || 'Nahrání se nepodařilo připravit.');
  const r = await fetch(prep.url, { method: 'PUT', headers: { 'Content-Type': f.type || 'application/octet-stream', 'x-upsert': 'false' }, body: f });
  if (!r.ok) throw new Error('Soubor se nepodařilo nahrát do úložiště.');
  const hash = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
  const sha = Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
  fd.delete('file');
  fd.set('upload_key', prep.key); fd.set('upload_name', f.name); fd.set('upload_size', String(f.size)); fd.set('upload_type', f.type); fd.set('upload_sha', sha);
  return fd;
}
import { DOC_CATEGORIES } from '@/lib/format';

type Opt = { id: string; name: string };
type Doc = { id?: string; title?: string; category?: string; folder?: string; description?: string | null; tags?: string[]; valid_until?: string | null; building_id?: string | null; client_id?: string | null };

function Meta({ d, buildings, clients }: { d: Doc; buildings: (Opt & { client: string })[]; clients: Opt[] }) {
  return (
    <>
      <div className="cols">
        <Field label="Název dokumentu" name="title" required><Input name="title" defaultValue={d.title} required /></Field>
        <Field label="Kategorie" name="category" required>
          <Select name="category" defaultValue={d.category || 'ostatni'}>{Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Budova" name="building" help="Dokument se zobrazí v kartě budovy.">
          <Select name="building" defaultValue={d.building_id || ''}><option value="">— bez vazby na budovu —</option>{buildings.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.client}</option>)}</Select>
        </Field>
        <Field label="Klient" name="client" help="Použije se, pokud není vybrána budova.">
          <Select name="client" defaultValue={d.client_id || ''}><option value="">— celá organizace —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="Složka" name="folder" help="Cesta oddělená lomítkem, např. PBŘ/2026"><Input name="folder" defaultValue={d.folder || ''} /></Field>
        <Field label="Platnost do" name="valid_until"><Input name="valid_until" type="date" defaultValue={d.valid_until || ''} /></Field>
      </div>
      <Field label="Štítky" name="tags" help="Oddělené čárkou."><Input name="tags" defaultValue={(d.tags || []).join(', ')} /></Field>
      <Field label="Popis" name="description"><Textarea name="description" rows={3} defaultValue={d.description || ''} /></Field>
    </>
  );
}

export function UploadForm({ buildings, clients, building, direct }: { buildings: (Opt & { client: string })[]; clients: Opt[]; building?: string; direct?: boolean }) {
  return (
    <ActionForm action={uploadDocumentAction} transform={direct ? directUpload : undefined}>
      <Field label="Soubor" name="file" required help="PDF, obrázky, Office, CSV, ZIP, GLB, DXF… max. 50 MB"><Input name="file" type="file" required /></Field>
      <Meta d={{ building_id: building || null }} buildings={buildings} clients={clients} />
      <div className="form-actions"><a className="btn" href="/dokumenty">Zrušit</a><Submit pendingText="Nahrávám…">Nahrát dokument</Submit></div>
    </ActionForm>
  );
}

export function EditDocForm({ d, buildings, clients }: { d: Doc; buildings: (Opt & { client: string })[]; clients: Opt[] }) {
  return (
    <ActionForm action={updateDocumentAction}>
      <input type="hidden" name="id" value={d.id} />
      <Meta d={d} buildings={buildings} clients={clients} />
      <Field label="Důvod změny" name="reason" help="Volitelné, uloží se do historie."><Input name="reason" maxLength={500} /></Field>
      <div className="form-actions"><Submit>Uložit údaje</Submit></div>
    </ActionForm>
  );
}

export function VersionForm({ id, direct }: { id: string; direct?: boolean }) {
  return (
    <ActionForm action={uploadVersionAction} resetOnOk transform={direct ? directUpload : undefined}>
      <input type="hidden" name="id" value={id} />
      <Field label="Soubor nové verze" name="file" required><Input name="file" type="file" required /></Field>
      <Field label="Poznámka ke změně" name="note"><Input name="note" maxLength={1000} /></Field>
      <div className="form-actions"><Submit className="btn sm primary" pendingText="Nahrávám…">Nahrát novou verzi</Submit></div>
    </ActionForm>
  );
}
