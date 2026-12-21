'use client';
import { ActionForm, Field, Input, Select, Submit, Textarea } from './form';
import { saveBuildingAction } from '@/lib/actions/objects';
import { BUILDING_TYPES } from '@/lib/format';

type B = Record<string, string | number | null | undefined>;
type Site = { id: string; name: string; client: string };

export function BuildingForm({ b = {}, sites, defaultSite, cancelHref }: { b?: B; sites: Site[]; defaultSite?: string; cancelHref: string }) {
  const v = (k: string) => (b[k] == null ? '' : String(b[k]).replace('.', ','));
  const clients = Array.from(new Set(sites.map((s) => s.client)));
  return (
    <ActionForm action={saveBuildingAction}>
      {b.id && <input type="hidden" name="id" value={String(b.id)} />}
      <h3>Identifikace</h3>
      <div className="cols">
        <Field label="Název budovy" name="name" required><Input name="name" defaultValue={v('name')} required /></Field>
        <Field label="Klient / areál" name="site" required>
          <Select name="site" defaultValue={String(b.site_id || defaultSite || '')} required>
            <option value="" disabled>Vyberte areál…</option>
            {clients.map((c) => <optgroup key={c} label={c}>{sites.filter((s) => s.client === c).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
          </Select>
        </Field>
        <Field label="Adresa" name="address"><Input name="address" defaultValue={v('address')} /></Field>
        <div className="cols">
          <Field label="GPS šířka" name="gps_lat" help="např. 50,0875"><Input name="gps_lat" defaultValue={v('gps_lat')} inputMode="decimal" /></Field>
          <Field label="GPS délka" name="gps_lng" help="např. 14,4213"><Input name="gps_lng" defaultValue={v('gps_lng')} inputMode="decimal" /></Field>
        </div>
      </div>
      <h3>Parametry</h3>
      <div className="cols3">
        <Field label="Typ objektu" name="building_type">
          <Select name="building_type" defaultValue={v('building_type')}><option value="">—</option>{BUILDING_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
        </Field>
        <Field label="Účel využití" name="purpose"><Input name="purpose" defaultValue={v('purpose')} /></Field>
        <Field label="Rok výstavby" name="year_built"><Input name="year_built" defaultValue={v('year_built')} inputMode="numeric" /></Field>
        <Field label="Nadzemní podlaží" name="floors_above"><Input name="floors_above" defaultValue={v('floors_above')} inputMode="numeric" /></Field>
        <Field label="Podzemní podlaží" name="floors_below"><Input name="floors_below" defaultValue={v('floors_below')} inputMode="numeric" /></Field>
        <Field label="Podlahová plocha (m²)" name="floor_area_m2"><Input name="floor_area_m2" defaultValue={v('floor_area_m2')} inputMode="decimal" /></Field>
        <Field label="Kapacita osob" name="capacity_persons"><Input name="capacity_persons" defaultValue={v('capacity_persons')} inputMode="numeric" /></Field>
      </div>
      <h3>Odpovědnosti</h3>
      <div className="cols3">
        <Field label="Vlastník" name="owner_name"><Input name="owner_name" defaultValue={v('owner_name')} /></Field>
        <Field label="Správce" name="manager_name"><Input name="manager_name" defaultValue={v('manager_name')} /></Field>
        <Field label="Odpovědné osoby" name="responsible_persons"><Input name="responsible_persons" defaultValue={v('responsible_persons')} /></Field>
      </div>
      <Field label="Poznámka" name="note"><Textarea name="note" defaultValue={v('note')} rows={3} /></Field>
      {b.id && <Field label="Důvod změny" name="reason" help="Volitelné. Uloží se do historie změn."><Input name="reason" maxLength={500} /></Field>}
      <div className="form-actions"><a className="btn" href={cancelHref}>Zrušit</a><Submit>{b.id ? 'Uložit změny' : 'Vytvořit budovu'}</Submit></div>
    </ActionForm>
  );
}
