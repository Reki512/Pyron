'use client';
import { ActionForm, Field, Input, Submit, Select } from './form';
import { addContactAction, addSiteAction, addFloorAction, addRoomAction } from '@/lib/actions/objects';

export function SiteForm({ client }: { client: string }) {
  return (
    <ActionForm action={addSiteAction} resetOnOk>
      <input type="hidden" name="client" value={client} />
      <div className="cols">
        <Field label="Název areálu" name="name" required><Input name="name" required placeholder="např. Hlavní areál" /></Field>
        <Field label="Adresa" name="address"><Input name="address" /></Field>
      </div>
      <input type="hidden" name="note" value="" />
      <div className="form-actions"><Submit className="btn sm primary">Přidat areál</Submit></div>
    </ActionForm>
  );
}

export function ContactForm({ client }: { client: string }) {
  return (
    <ActionForm action={addContactAction} resetOnOk>
      <input type="hidden" name="client" value={client} />
      <div className="cols">
        <Field label="Jméno" name="full_name" required><Input name="full_name" required /></Field>
        <Field label="Pozice" name="position"><Input name="position" /></Field>
        <Field label="E-mail" name="email"><Input name="email" type="email" /></Field>
        <Field label="Telefon" name="phone"><Input name="phone" type="tel" /></Field>
      </div>
      <div className="form-actions"><Submit className="btn sm primary">Přidat kontakt</Submit></div>
    </ActionForm>
  );
}

export function FloorForm({ building, nextLevel }: { building: string; nextLevel: number }) {
  return (
    <ActionForm action={addFloorAction} resetOnOk>
      <input type="hidden" name="building" value={building} />
      <div className="cols">
        <Field label="Název" name="name" required help="např. 1. NP, 1. PP"><Input name="name" required defaultValue={nextLevel >= 1 ? `${nextLevel}. NP` : ''} /></Field>
        <Field label="Číslo podlaží" name="level" required help="1 = první nadzemní, -1 = první podzemní"><Input name="level" inputMode="numeric" defaultValue={String(nextLevel)} required /></Field>
        <Field label="Konstrukční výška (m)" name="height_m"><Input name="height_m" inputMode="decimal" /></Field>
        <Field label="Plocha (m²)" name="area_m2"><Input name="area_m2" inputMode="decimal" /></Field>
      </div>
      <div className="form-actions"><Submit className="btn sm primary">Přidat podlaží</Submit></div>
    </ActionForm>
  );
}

export function RoomForm({ building, floors }: { building: string; floors: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addRoomAction} resetOnOk>
      <input type="hidden" name="building" value={building} />
      <div className="cols">
        <Field label="Podlaží" name="floor" required><Select name="floor" required>{floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>
        <Field label="Kód" name="code"><Input name="code" placeholder="např. 1.05" /></Field>
        <Field label="Název" name="name" required><Input name="name" required /></Field>
        <Field label="Účel" name="purpose"><Input name="purpose" /></Field>
        <Field label="Plocha (m²)" name="area_m2"><Input name="area_m2" inputMode="decimal" /></Field>
        <Field label="Kapacita osob" name="capacity_persons"><Input name="capacity_persons" inputMode="numeric" /></Field>
      </div>
      <div className="form-actions"><Submit className="btn sm primary">Přidat místnost</Submit></div>
    </ActionForm>
  );
}
