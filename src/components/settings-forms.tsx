'use client';
import { ActionForm, Field, Input, Select, Submit } from './form';
import { addMemberAction, createRoleAction, updateOrgAction } from '@/lib/actions/org';

export function OrgForm({ o, disabled }: { o: { name: string; ico: string | null; address: string | null }; disabled: boolean }) {
  return (
    <ActionForm action={updateOrgAction}>
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 14 }}>
        <div className="cols">
          <Field label="Název" name="name" required><Input name="name" defaultValue={o.name} required /></Field>
          <Field label="IČO" name="ico"><Input name="ico" defaultValue={o.ico || ''} /></Field>
        </div>
        <Field label="Adresa" name="address"><Input name="address" defaultValue={o.address || ''} /></Field>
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
