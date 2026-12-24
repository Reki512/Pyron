'use client';
import { ActionForm, Field, Input, Select, Submit } from './form';
import { addMemberAction, createRoleAction } from '@/lib/actions/org';
import { saveOrgDetailsAction } from '@/lib/actions/settings';

type Org = Record<string, string | number | boolean | null>;
export function OrgForm({ o, disabled }: { o: Org; disabled: boolean }) {
  const T = (k: string, l: string, x: { help?: string; type?: string } = {}) => <Field label={l} name={k} help={x.help}><Input name={k} type={x.type} defaultValue={String(o[k] ?? '')} /></Field>;
  return (
    <ActionForm action={saveOrgDetailsAction}>
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 14 }}>
        <div className="cols">{T('name', 'Název *')}{T('address', 'Adresa')}{T('ico', 'IČO')}{T('dic', 'DIČ')}{T('email', 'E-mail')}{T('phone', 'Telefon')}</div>
        <h3 className="sec">Fakturace</h3>
        <div className="cols">{T('bank_account', 'Číslo účtu', { help: 'např. 123456789/0100' })}{T('iban', 'IBAN', { help: 'Pro QR platbu na faktuře.' })}</div>
        <label className="check"><input type="checkbox" name="vat_payer" value="1" defaultChecked={!!o.vat_payer} />Plátce DPH</label>
        <h3 className="sec">Dokumenty a uchovávání dat</h3>
        <div className="cols">{T('document_footer', 'Zápatí dokumentů')}<Field label="Barva dokumentů" name="brand_color"><Input name="brand_color" type="color" defaultValue={String(o.brand_color || '#0071E3')} /></Field>{T('retention_days', 'Uchovávat smazané dokumenty (dnů)', { help: 'Po uplynutí je lze v sekci Data a zálohy trvale odstranit.' })}</div>
        {!disabled && <div className="form-actions"><Submit>Uložit</Submit></div>}
      </fieldset>
    </ActionForm>
  );
}

export function AddMemberForm({ roles, clients }: { roles: { id: string; name: string; key: string }[]; clients: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addMemberAction} resetOnOk>
      <div className="cols3">
        <Field label="E-mail uživatele" name="email" required help="Uživatel musí mít v PYRONu účet."><Input name="email" type="email" required /></Field>
        <Field label="Role" name="role" required><Select name="role" required defaultValue={roles.find((r) => r.key === 'viewer')?.id}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
        <Field label="Omezit na klienta" name="client" help="Klientský přístup: vidí jen data vybraného klienta.">
          <Select name="client" defaultValue=""><option value="">— bez omezení —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      </div>
      <div className="form-actions"><Submit>Přidat uživatele</Submit></div>
    </ActionForm>
  );
}

export function NewRoleForm({ roles }: { roles: { id: string; name: string }[] }) {
  return (
    <ActionForm action={createRoleAction} resetOnOk>
      <div className="cols3">
        <Field label="Název role" name="name" required><Input name="name" required /></Field>
        <Field label="Popis" name="description"><Input name="description" /></Field>
        <Field label="Vyjít z role" name="base"><Select name="base" defaultValue=""><option value="">— prázdná —</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
      </div>
      <div className="form-actions"><Submit>Vytvořit roli</Submit></div>
    </ActionForm>
  );
}
