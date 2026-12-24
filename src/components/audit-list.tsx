import { byTable, optLabel } from '@/lib/modules';
import { DOC_CATEGORIES, DOC_STATUS, fmtDate, fmtDateTime } from '@/lib/format';

const TABLES: Record<string, string> = { buildings: 'Budova', floors: 'Podlaží', rooms: 'Místnost', documents: 'Dokument', document_versions: 'Verze dokumentu', clients: 'Klient', sites: 'Areál', contacts: 'Kontakt', evacuation_scenarios: 'Evakuační scénář', organizations: 'Organizace', organization_members: 'Členství', roles: 'Role', role_permissions: 'Oprávnění role', asset_events: 'Servisní záznam', inspection_assets: 'Zařízení v kontrole', risk_measures: 'Opatření', floor_plans: 'Půdorys', models_3d: '3D model', simulation_projects: 'Simulační projekt', simulation_scenarios: 'Scénář požáru', simulation_jobs: 'Výpočet FDS', compute_workers: 'Výpočetní worker', calculation_results: 'Výpočet', report_definitions: 'Uložený report', course_lessons: 'Lekce', course_questions: 'Otázka testu', training_assignments: 'Školení', time_entries: 'Odpracované hodiny', payments: 'Úhrada', attachments: 'Příloha', integration_sources: 'Zdroj dat', subscriptions: 'Předplatné', custom_fields: 'Vlastní pole', document_categories: 'Kategorie dokumentů', asset_categories: 'Typ zařízení', calendar_events: 'Událost' };
const ACT: Record<string, string> = { INSERT: 'vytvořeno', UPDATE: 'upraveno', DELETE: 'smazáno' };
const HIDE = new Set(['id', 'organization_id', 'created_at', 'updated_at', 'created_by', 'search', 'model', 'approved_by', 'client_id', 'site_id', 'building_id', 'floor_id', 'document_id', 'role_id', 'user_id', 'storage_key', 'sha256', 'summary', 'data', 'custom', 'checklist', 'answers', 'items', 'qr_token', 'signature', 'signed_by', 'closed_by', 'revision', 'logo_attachment_id', 'method_id', 'template_id', 'asset_id', 'room_id', 'category_id', 'employee_id', 'course_id', 'invoice_id', 'job_id', 'lessons_done', 'plan', 'params', 'due_checked_at']);
const LABELS: Record<string, string> = {
  name: 'Název', title: 'Název', address: 'Adresa', status: 'Stav', category: 'Kategorie', folder: 'Složka', tags: 'Štítky', description: 'Popis', valid_until: 'Platnost do',
  current_version: 'Verze', approved_at: 'Schváleno', deleted_at: 'V koši od', archived_at: 'Archivováno', capacity_persons: 'Kapacita osob', floor_area_m2: 'Podlahová plocha',
  floors_above: 'Nadzemní podlaží', floors_below: 'Podzemní podlaží', year_built: 'Rok výstavby', building_type: 'Typ objektu', purpose: 'Účel', gps_lat: 'GPS šířka', gps_lng: 'GPS délka',
  owner_name: 'Vlastník', manager_name: 'Správce', responsible_persons: 'Odpovědné osoby', note: 'Poznámka', ico: 'IČO', dic: 'DIČ', email: 'E-mail', phone: 'Telefon',
  level: 'Úroveň', height_m: 'Výška', area_m2: 'Plocha', code: 'Kód', full_name: 'Jméno', position: 'Pozice', file_name: 'Soubor', version: 'Verze',
};

function val(v: unknown, f?: string, t?: string) {
  if (v == null || v === '') return '—';
  const d = t ? byTable(t) : undefined, o = d?.status?.k === f ? d?.status?.o : d?.fields.find((x) => x.k === f)?.o;
  if (o) return optLabel(o, v);
  if (typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v)) return '(změněno)';
  if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) return fmtDate(v);
  if (f === 'status' && typeof v === 'string' && DOC_STATUS[v]) return DOC_STATUS[v].label;
  if (f === 'category' && typeof v === 'string' && DOC_CATEGORIES[v]) return DOC_CATEGORIES[v];
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDateTime(v);
  if (Array.isArray(v)) return v.join(', ') || '—';
  if (typeof v === 'boolean') return v ? 'ano' : 'ne';
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 80);
  return String(v).slice(0, 120);
}

const cap = (s?: string) => s ? s[0].toUpperCase() + s.slice(1) : '';
type Row = { id: number; table_name: string; action: string; changed_fields: string[] | null; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; reason: string | null; full_name: string | null; email: string | null; created_at: string };

/** Auditní historie: autor, čas, důvod, původní a nová hodnota. */
export function AuditList({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="muted small">Žádné záznamy.</p>;
  return (
    <ul className="timeline">
      {rows.map((r) => {
        const name = (r.new_data?.name || r.new_data?.title || r.old_data?.name || r.old_data?.title || r.new_data?.full_name || '') as string;
        const fields = (r.changed_fields || []).filter((f) => !HIDE.has(f));
        return (
          <li key={r.id}>
            <span className="dot" />
            <div>
              <b>{TABLES[r.table_name] || cap(byTable(r.table_name)?.one) || r.table_name}</b> {name && <>„{name}“ </>}{ACT[r.action]}
              <span className="muted"> · {r.full_name || r.email || 'systém'}</span>
              {r.reason && <div className="small">Důvod: {r.reason}</div>}
              {r.action === 'UPDATE' && fields.length > 0 && (
                <div className="small muted" style={{ marginTop: 4 }}>
                  {fields.slice(0, 8).map((f) => <div key={f}>{byTable(r.table_name)?.fields.find((x) => x.k === f)?.l || LABELS[f] || f}: {val(r.old_data?.[f], f, r.table_name)} → <b style={{ color: 'var(--ink)' }}>{val(r.new_data?.[f], f, r.table_name)}</b></div>)}
                  {fields.length > 8 && <div>+ {fields.length - 8} dalších polí</div>}
                </div>
              )}
            </div>
            <span className="small muted">{fmtDateTime(r.created_at)}</span>
          </li>
        );
      })}
    </ul>
  );
}
