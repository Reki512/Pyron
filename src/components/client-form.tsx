'use client';
import { ActionForm, Field, Input, Submit, Textarea } from './form';
import { saveClientAction } from '@/lib/actions/objects';

type C = { id?: string; name?: string; ico?: string | null; dic?: string | null; address?: string | null; email?: string | null; phone?: string | null; note?: string | null };
export function ClientForm({ c = {}, cancelHref }: { c?: C; cancelHref?: string }) {
  return (
    <ActionForm action={saveClientAction}>
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <div className="cols">
        <Field label="Název / jméno" name="name" required><Input name="name" defaultValue={c.name} required /></Field>
        <Field label="Adresa" name="address"><Input name="address" defaultValue={c.address || ''} /></Field>
      </div>
      <div className="cols3">
        <Field label="IČO" name="ico"><Input name="ico" defaultValue={c.ico || ''} inputMode="numeric" /></Field>
        <Field label="DIČ" name="dic"><Input name="dic" defaultValue={c.dic || ''} /></Field>
        <Field label="Telefon" name="phone"><Input name="phone" defaultValue={c.phone || ''} type="tel" /></Field>
      </div>
      <Field label="E-mail" name="email"><Input name="email" defaultValue={c.email || ''} type="email" /></Field>
      <Field label="Poznámka" name="note"><Textarea name="note" defaultValue={c.note || ''} rows={3} /></Field>
      <div className="form-actions">{cancelHref && <a className="btn" href={cancelHref}>Zrušit</a>}<Submit>{c.id ? 'Uložit změny' : 'Vytvořit klienta'}</Submit></div>
    </ActionForm>
  );
}
