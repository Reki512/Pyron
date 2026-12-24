-- PYRON · Fáze 2–7: moduly požární ochrany, studia, simulace, PBŘ, obchod, academy, portál, předplatné.
-- Rychlé RLS politiky: práva a rozsah klienta se vyhodnotí jednou na dotaz (InitPlan), ne pro každý řádek.

-- ============ Předplatné (kvůli bráně modulů musí existovat před pomocnými funkcemi) ============
create table public.platform_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());

create table public.subscription_plans (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name text not null, description text, sort int not null default 100, active boolean not null default true,
  modules text[],                       -- null = všechny moduly
  limits jsonb not null default '{}',   -- users, buildings, assets, storage_mb, projects, compute_credits; chybí/null = bez limitu
  price_month numeric(12,2), currency text not null default 'CZK', trial_days int,
  updated_at timestamptz not null default now()
);
create table public.subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan_key text not null references public.subscription_plans(key),
  status text not null default 'aktivni' check (status in ('zkusebni','aktivni','pozastaveno','ukonceno')),
  trial_until date, current_until date,
  requested_plan text references public.subscription_plans(key), requested_at timestamptz, requested_by uuid,
  billing jsonb not null default '{}', updated_at timestamptz not null default now()
);
create table public.compute_credits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  delta numeric(12,3) not null, reason text not null, job_id uuid, created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index compute_credits_org on public.compute_credits(organization_id, created_at desc);

create or replace function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid()) $$;

-- Je oprávnění dostupné v tarifu organizace? (modul 'organizace' vždy)
create or replace function public.plan_allows(org uuid, perm text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.modules is null or m.module = any(p.modules) or m.module in ('organizace','klienti','objekty','dokumenty')
    from subscriptions s join subscription_plans p on p.key = s.plan_key, permissions m where s.organization_id = org and m.key = perm), true) $$;

create or replace function public.has_perm(org uuid, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m join role_permissions rp on rp.role_id = m.role_id
    where m.organization_id = org and m.user_id = auth.uid() and rp.permission_key = perm) and plan_allows(org, perm)
$$;
create or replace function public.my_permissions(p_org uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select rp.permission_key from organization_members m join role_permissions rp on rp.role_id = m.role_id
  where m.organization_id = p_org and m.user_id = auth.uid() and plan_allows(p_org, rp.permission_key)
$$;
create or replace function public.orgs_with_perm(perm text) returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(m.organization_id), '{}') from organization_members m
  where m.user_id = auth.uid() and exists (select 1 from role_permissions rp where rp.role_id = m.role_id and rp.permission_key = perm)
    and plan_allows(m.organization_id, perm) $$;
create or replace function public.my_orgs() returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(organization_id), '{}') from organization_members where user_id = auth.uid() $$;
create or replace function public.unscoped_orgs() returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(organization_id), '{}') from organization_members where user_id = auth.uid() and client_id is null $$;
create or replace function public.scoped_clients() returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(client_id), '{}') from organization_members where user_id = auth.uid() and client_id is not null $$;

-- Zrychlení politik jádra
drop policy buildings_select on public.buildings;
create policy buildings_select on public.buildings for select to authenticated using (organization_id = any((select orgs_with_perm('objects.read'))::uuid[])
  and (organization_id = any((select unscoped_orgs())::uuid[]) or client_id = any((select scoped_clients())::uuid[])));
drop policy clients_select on public.clients;
create policy clients_select on public.clients for select to authenticated using (organization_id = any((select orgs_with_perm('clients.read'))::uuid[])
  and (organization_id = any((select unscoped_orgs())::uuid[]) or id = any((select scoped_clients())::uuid[])));
drop policy documents_select on public.documents;
create policy documents_select on public.documents for select to authenticated using (organization_id = any((select orgs_with_perm('documents.read'))::uuid[])
  and (organization_id = any((select unscoped_orgs())::uuid[]) or (client_id = any((select scoped_clients())::uuid[]) and deleted_at is null)));

-- ============ Organizace: nastavení a branding ============
alter table public.organizations
  add column dic text check (char_length(dic) <= 20), add column email text, add column phone text,
  add column bank_account text check (char_length(bank_account) <= 60), add column iban text check (iban is null or iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$'),
  add column vat_payer boolean not null default false, add column brand_color text check (brand_color is null or brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column logo_attachment_id uuid, add column document_footer text check (char_length(document_footer) <= 300),
  add column retention_days int check (retention_days between 30 and 36500), add column due_checked_at timestamptz;
alter table public.profiles add column phone text check (char_length(phone) <= 40), add column prefs jsonb not null default '{}';

create table public.custom_fields (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  entity text not null check (char_length(entity) <= 60), key text not null check (key ~ '^[a-z0-9_]{1,40}$'), label text not null check (char_length(label) between 1 and 100),
  type text not null default 'text' check (type in ('text','number','date','select','bool')), options text[] not null default '{}', sort int not null default 100,
  created_at timestamptz not null default now(), unique (organization_id, entity, key)
);
create table public.document_categories (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  key text not null check (key ~ '^x_[a-z0-9_]{1,40}$'), name text not null check (char_length(name) between 1 and 100), created_at timestamptz not null default now(), unique (organization_id, key)
);
alter table public.documents add column asset_id uuid;
alter table public.documents drop constraint documents_category_check;
alter table public.documents add constraint documents_category_check check (category ~ '^(x_)?[a-z0-9_]{2,42}$');

-- České názvy výchozích rolí
update public.roles set name = case key when 'super_admin' then 'Správce platformy' when 'org_admin' then 'Správce organizace' when 'fire_specialist' then 'Specialista PO' when 'engineer' then 'Projektant' when 'technician' then 'Technik' when 'facility_manager' then 'Správce objektů' when 'employee' then 'Zaměstnanec' when 'client' then 'Klient' when 'auditor' then 'Auditor' when 'viewer' then 'Čtenář' else name end where organization_id is null;

-- ============ Číselné řady ============
create table public.counters (organization_id uuid not null references public.organizations(id) on delete cascade, key text not null, n int not null default 0, primary key (organization_id, key));
create or replace function public.next_code(org uuid, prefix text) returns text language plpgsql security definer set search_path = public as $$
declare v int; y text := to_char(now() at time zone 'Europe/Prague', 'YYYY');
begin
  insert into counters(organization_id, key, n) values (org, prefix || '-' || y, 1)
    on conflict (organization_id, key) do update set n = counters.n + 1 returning n into v;
  return prefix || '-' || y || '-' || lpad(v::text, 4, '0');
end $$;
create or replace function public.assign_code() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.code is null or new.code = '' then new.code := next_code(new.organization_id, tg_argv[0]); end if; return new; end $$;

-- ============ Obecné triggery ============
create or replace function public.client_from_building() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.building_id is not null then select b.client_id into new.client_id from buildings b where b.id = new.building_id; end if; return new; end $$;

-- Stavový proces: argumenty = (modul, přechody json, stavy vyžadující *.approve json)
create or replace function public.guard_transition() returns trigger language plpgsql security definer set search_path = public as $$
declare t jsonb := tg_argv[1]::jsonb; appr jsonb := tg_argv[2]::jsonb;
begin
  if tg_op = 'INSERT' then
    if appr ? new.status and auth.uid() is not null and not has_perm(new.organization_id, tg_argv[0] || '.approve') then
      raise exception 'Tento stav může nastavit jen role s oprávněním %', tg_argv[0] || '.approve' using errcode = '42501'; end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if not coalesce((t -> old.status) ? new.status, false) then
      raise exception 'Přechod ze stavu % do stavu % není povolen', old.status, new.status using errcode = '22023'; end if;
    if (appr ? new.status or appr ? old.status) and auth.uid() is not null and not has_perm(new.organization_id, tg_argv[0] || '.approve') then
      raise exception 'Schválení vyžaduje oprávnění %', tg_argv[0] || '.approve' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

-- Audit: velké sloupce se do historie neukládají (jen informace, že se změnily)
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; f text[]; org uuid; rid uuid; heavy text[] := array['search','data','model','plan','fds_input','log_tail','token_hash','underlay','props','signature','result'];
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then
    select array_agg(k) into f from jsonb_object_keys(n) k where (o -> k) is distinct from (n -> k) and k not in ('updated_at','search');
    if f is null then return new; end if;
  end if;
  o := o - heavy; n := n - heavy;
  org := coalesce((n ->> 'organization_id')::uuid, (o ->> 'organization_id')::uuid);
  if tg_table_name = 'organizations' then org := coalesce((n->>'id')::uuid, (o->>'id')::uuid);
    if f <@ array['due_checked_at'] then return new; end if;
    if tg_op = 'DELETE' then org := null; end if; end if;
  rid := coalesce((n ->> 'id')::uuid, (o ->> 'id')::uuid);
  insert into audit_logs(organization_id, table_name, record_id, action, old_data, new_data, changed_fields, reason, actor_id)
  values (org, tg_table_name, rid, tg_op, o, n, f, nullif(current_setting('pyron.change_reason', true), ''), auth.uid());
  return coalesce(new, old);
end $$;

-- ============ FÁZE 2: zařízení, kontroly, závady, rizika, úkoly ============
alter table public.rooms add constraint rooms_id_org unique (id, organization_id);

create table public.asset_categories (
  id uuid primary key default gen_random_uuid(), organization_id uuid references public.organizations(id) on delete cascade, -- null = systémová
  key text not null, name text not null check (char_length(name) between 1 and 100), plan_type text, sort int not null default 100, created_at timestamptz not null default now()
);
create unique index asset_categories_key on public.asset_categories (coalesce(organization_id,'00000000-0000-0000-0000-000000000000'::uuid), key);

create table public.assets (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, floor_id uuid, room_id uuid,
  category_id uuid not null references public.asset_categories(id), code text not null check (char_length(code) between 1 and 60), name text not null check (char_length(name) between 1 and 200),
  manufacturer text check (char_length(manufacturer) <= 200), model text check (char_length(model) <= 200), serial_no text check (char_length(serial_no) <= 120),
  manufactured_on date, installed_on date, status text not null default 'v_provozu' check (status in ('v_provozu','omezeno','mimo_provoz','vyrazeno')),
  responsible_id uuid references auth.users(id) on delete set null, location_note text check (char_length(location_note) <= 300),
  last_inspection_on date, next_inspection_on date, inspection_interval_months int check (inspection_interval_months between 1 and 600), interval_source text check (char_length(interval_source) <= 300),
  x numeric(10,3), y numeric(10,3), z numeric(10,3), qr_token uuid not null default gen_random_uuid() unique,
  retired_on date, retired_reason text check (char_length(retired_reason) <= 500), note text check (char_length(note) <= 4000), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, organization_id), unique (organization_id, code),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (floor_id, organization_id) references public.floors(id, organization_id) on delete set null (floor_id),
  foreign key (room_id, organization_id) references public.rooms(id, organization_id) on delete set null (room_id)
);
create index assets_building on public.assets(building_id); create index assets_next on public.assets(organization_id, next_inspection_on);
create index assets_cat on public.assets(category_id);

create table public.asset_events (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, asset_id uuid not null, 
  kind text not null check (kind in ('instalace','servis','oprava','kontrola','premisteni','vyrazeni','zmena_stavu','poznamka')),
  happened_on date not null default current_date, description text check (char_length(description) <= 4000), cost numeric(12,2) check (cost >= 0), performed_by text check (char_length(performed_by) <= 200),
  inspection_id uuid, created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  foreign key (asset_id, organization_id) references public.assets(id, organization_id) on delete cascade
);
create index asset_events_asset on public.asset_events(asset_id, happened_on desc);

create table public.inspection_templates (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200), kind text not null default 'kontrola' check (kind in ('kontrola','revize','odborna_zkouska','servis')),
  category_id uuid references public.asset_categories(id), interval_months int check (interval_months between 1 and 600), interval_source text check (char_length(interval_source) <= 300),
  items jsonb not null default '[]', version int not null default 1, active boolean not null default true, note text check (char_length(note) <= 4000),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);

create table public.inspections (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, code text not null, title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'kontrola' check (kind in ('kontrola','revize','odborna_zkouska','servis')),
  template_id uuid, checklist jsonb not null default '[]', answers jsonb not null default '{}',
  assignee_id uuid references auth.users(id) on delete set null, planned_on date not null, started_at timestamptz, finished_at timestamptz,
  status text not null default 'naplanovano' check (status in ('naplanovano','probiha','ke_schvaleni','dokonceno','archivovano')),
  result text check (result in ('vyhovuje','s_vyhradami','nevyhovuje')), summary text check (char_length(summary) <= 8000),
  inspector_name text check (char_length(inspector_name) <= 200), inspector_cert text check (char_length(inspector_cert) <= 200),
  signed_name text check (char_length(signed_name) <= 200), signed_at timestamptz, signed_by uuid, signature text check (char_length(signature) <= 60000),
  approved_by uuid, approved_at timestamptz, valid_until date, note text check (char_length(note) <= 4000), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (template_id, organization_id) references public.inspection_templates(id, organization_id) on delete set null (template_id)
);
create index inspections_plan on public.inspections(organization_id, status, planned_on); create index inspections_building on public.inspections(building_id);

create table public.inspection_assets (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, inspection_id uuid not null, asset_id uuid not null,
  result text check (result in ('vyhovuje','nevyhovuje','nekontrolovano')), note text check (char_length(note) <= 2000), updated_at timestamptz not null default now(),
  unique (inspection_id, asset_id),
  foreign key (inspection_id, organization_id) references public.inspections(id, organization_id) on delete cascade,
  foreign key (asset_id, organization_id) references public.assets(id, organization_id) on delete cascade
);
create index inspection_assets_asset on public.inspection_assets(asset_id);

create table public.incidents (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, room_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'pozar' check (kind in ('pozar','nebezpecna_udalost','pracovni_uraz','jina')), happened_at timestamptz not null,
  place text check (char_length(place) <= 300), description text check (char_length(description) <= 8000), affected_persons text check (char_length(affected_persons) <= 2000), injured_count int check (injured_count >= 0),
  damage_amount numeric(14,2) check (damage_amount >= 0), causes text check (char_length(causes) <= 4000), investigation text check (char_length(investigation) <= 8000), measures text check (char_length(measures) <= 4000),
  final_report text check (char_length(final_report) <= 8000), status text not null default 'nahlaseno' check (status in ('nahlaseno','v_setreni','opatreni','uzavreno')),
  responsible_id uuid references auth.users(id) on delete set null, custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (room_id, organization_id) references public.rooms(id, organization_id) on delete set null (room_id)
);
create table public.evacuation_drills (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, code text not null, title text not null check (char_length(title) between 1 and 200),
  planned_on date not null, held_at timestamptz, responsible_id uuid references auth.users(id) on delete set null, participants int check (participants >= 0),
  measured_s int check (measured_s >= 0), target_s int check (target_s >= 0), target_source text check (char_length(target_source) <= 300),
  observations text check (char_length(observations) <= 8000), shortcomings text check (char_length(shortcomings) <= 8000), measures text check (char_length(measures) <= 4000),
  status text not null default 'naplanovano' check (status in ('naplanovano','provedeno','vyhodnoceno','zruseno')), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);

create table public.defects (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, floor_id uuid, room_id uuid, asset_id uuid, inspection_id uuid, incident_id uuid, drill_id uuid,
  code text not null, title text not null check (char_length(title) between 1 and 200), description text check (char_length(description) <= 8000), category text check (char_length(category) <= 100),
  severity text not null default 'stredni' check (severity in ('nizka','stredni','vysoka','kriticka')), found_on date not null default current_date, source text check (char_length(source) <= 200),
  assignee_id uuid references auth.users(id) on delete set null, due_on date, corrective_action text check (char_length(corrective_action) <= 4000),
  status text not null default 'nova' check (status in ('nova','posouzena','pridelena','v_reseni','k_overeni','odstranena','uzavrena')),
  cost numeric(12,2) check (cost >= 0), resolution_note text check (char_length(resolution_note) <= 4000), resolved_on date, closed_by uuid, closed_at timestamptz,
  x numeric(10,3), y numeric(10,3), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (floor_id, organization_id) references public.floors(id, organization_id) on delete set null (floor_id),
  foreign key (room_id, organization_id) references public.rooms(id, organization_id) on delete set null (room_id),
  foreign key (asset_id, organization_id) references public.assets(id, organization_id) on delete set null (asset_id),
  foreign key (inspection_id, organization_id) references public.inspections(id, organization_id) on delete set null (inspection_id),
  foreign key (incident_id, organization_id) references public.incidents(id, organization_id) on delete set null (incident_id),
  foreign key (drill_id, organization_id) references public.evacuation_drills(id, organization_id) on delete set null (drill_id)
);
create index defects_status on public.defects(organization_id, status, due_on); create index defects_building on public.defects(building_id);

create table public.risk_methods (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200), version int not null default 1, description text check (char_length(description) <= 4000), source text check (char_length(source) <= 500),
  p_scale jsonb not null, i_scale jsonb not null, levels jsonb not null, active boolean not null default true,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.risk_library (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200), category text check (char_length(category) <= 100), hazard text check (char_length(hazard) <= 4000), threatened text check (char_length(threatened) <= 2000), measures text check (char_length(measures) <= 4000),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.risks (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, floor_id uuid, room_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200),
  category text check (char_length(category) <= 100), hazard text check (char_length(hazard) <= 4000), threatened text check (char_length(threatened) <= 2000), method_id uuid not null,
  p_before int check (p_before between 1 and 10), i_before int check (i_before between 1 and 10), score_before int generated always as (p_before * i_before) stored,
  p_after int check (p_after between 1 and 10), i_after int check (i_after between 1 and 10), score_after int generated always as (p_after * i_after) stored,
  status text not null default 'navrh' check (status in ('navrh','ke_schvaleni','schvaleno','archivovano')), owner_id uuid references auth.users(id) on delete set null, review_on date,
  approved_by uuid, approved_at timestamptz, note text check (char_length(note) <= 4000), x numeric(10,3), y numeric(10,3), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (floor_id, organization_id) references public.floors(id, organization_id) on delete set null (floor_id),
  foreign key (room_id, organization_id) references public.rooms(id, organization_id) on delete set null (room_id),
  foreign key (method_id, organization_id) references public.risk_methods(id, organization_id)
);
create index risks_building on public.risks(building_id);
create table public.risk_measures (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, risk_id uuid not null, kind text not null default 'preventivni' check (kind in ('preventivni','napravne')),
  description text not null check (char_length(description) between 1 and 2000), responsible_id uuid references auth.users(id) on delete set null, due_on date, done_on date, created_at timestamptz not null default now(),
  foreign key (risk_id, organization_id) references public.risks(id, organization_id) on delete cascade
);
create table public.risk_assessments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, risk_id uuid not null, method_id uuid not null, method_version int, 
  p_before int, i_before int, p_after int, i_after int, assessed_by uuid default auth.uid(), created_at timestamptz not null default now(),
  foreign key (risk_id, organization_id) references public.risks(id, organization_id) on delete cascade
);
create index risk_assessments_risk on public.risk_assessments(risk_id, created_at);

create table public.tasks (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, building_id uuid, job_id uuid,
  title text not null check (char_length(title) between 1 and 200), description text check (char_length(description) <= 8000), category text check (char_length(category) <= 60),
  status text not null default 'novy' check (status in ('novy','probiha','ceka','hotovo')), priority text not null default 'normalni' check (priority in ('nizka','normalni','vysoka','urgentni')),
  start_on date, due_on date, assignee_id uuid references auth.users(id) on delete set null, checklist jsonb not null default '[]',
  recurrence text not null default 'zadne' check (recurrence in ('zadne','denne','tydne','mesicne','ctvrtletne','rocne')), recurrence_until date, remind_days int not null default 1 check (remind_days between 0 and 90),
  completed_at timestamptz, custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete set null (client_id)
);
create index tasks_due on public.tasks(organization_id, status, due_on); create index tasks_assignee on public.tasks(assignee_id);
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, building_id uuid,
  title text not null check (char_length(title) between 1 and 200), description text check (char_length(description) <= 4000), category text check (char_length(category) <= 60),
  starts_at timestamptz not null, ends_at timestamptz, all_day boolean not null default false, location text check (char_length(location) <= 300), assignee_id uuid references auth.users(id) on delete set null,
  recurrence text not null default 'zadne' check (recurrence in ('zadne','denne','tydne','mesicne','ctvrtletne','rocne')), recurrence_until date,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id), check (ends_at is null or ends_at >= starts_at),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete set null (client_id)
);
create index calendar_events_start on public.calendar_events(organization_id, starts_at);

-- ============ FÁZE 3: půdorysy, 3D, BIM, požární úseky, materiály ============
create table public.fire_compartments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, code text not null check (char_length(code) between 1 and 60), name text check (char_length(name) <= 200),
  area_m2 numeric(12,2) check (area_m2 >= 0), fire_load numeric(10,2) check (fire_load >= 0), fire_load_source text check (char_length(fire_load_source) <= 300),
  spb text check (char_length(spb) <= 20), spb_source text check (char_length(spb_source) <= 300), persons int check (persons >= 0), note text check (char_length(note) <= 4000), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id), unique (building_id, code),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);
-- Společný geometrický model podlaží: jeden zdroj pro 2D, 3D, digitální dvojče, FDS i evakuaci. Každý prvek má ID a volitelnou vazbu ref {t: tabulka, id}.
create table public.floor_plans (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, floor_id uuid not null unique,
  data jsonb not null default '{"v":1,"elements":[]}', revision int not null default 1, updated_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, organization_id), check (pg_column_size(data) < 8000000),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade,
  foreign key (floor_id, organization_id) references public.floors(id, organization_id) on delete cascade
);
create index floor_plans_building on public.floor_plans(building_id);
create table public.plan_versions (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, plan_id uuid not null, revision int not null, data jsonb not null, note text check (char_length(note) <= 500),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (plan_id, revision),
  foreign key (plan_id, organization_id) references public.floor_plans(id, organization_id) on delete cascade
);
create table public.models_3d (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, name text not null check (char_length(name) between 1 and 200), format text not null check (format in ('ifc','glb','gltf','obj','fbx','stl','xyz','ply')),
  version int not null default 1, attachment_id uuid not null, transform jsonb not null default '{}', meta jsonb not null default '{}', created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, organization_id), foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);
create table public.bim_elements (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, model_id uuid not null, global_id text not null, ifc_type text not null, name text, storey text, express_id int, props jsonb not null default '{}',
  ref_table text check (ref_table in ('rooms','floors','assets','fire_compartments')), ref_id uuid, unique (model_id, global_id),
  foreign key (model_id, organization_id) references public.models_3d(id, organization_id) on delete cascade
);
create index bim_elements_model on public.bim_elements(model_id, ifc_type);
create table public.materials (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, library text not null default 'Vlastní' check (char_length(library) between 1 and 100),
  name text not null check (char_length(name) between 1 and 200), category text not null check (char_length(category) <= 60), manufacturer text check (char_length(manufacturer) <= 200),
  density numeric(10,3) check (density >= 0), conductivity numeric(10,4) check (conductivity >= 0), specific_heat numeric(10,4) check (specific_heat >= 0), emissivity numeric(4,3) check (emissivity between 0 and 1), thickness_mm numeric(10,2) check (thickness_mm >= 0),
  reaction_class text check (char_length(reaction_class) <= 40), fire_resistance text check (char_length(fire_resistance) <= 60), params text check (char_length(params) <= 4000),
  source text check (char_length(source) <= 500), source_date date, certificate text check (char_length(certificate) <= 300), verified text not null default 'neovereno' check (verified in ('neovereno','overeno')), verified_by uuid, verified_at timestamptz,
  note text check (char_length(note) <= 4000), custom jsonb not null default '{}', created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  check (verified = 'neovereno' or source is not null)
);

-- ============ FÁZE 4: simulační infrastruktura ============
create table public.simulation_projects (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, name text not null check (char_length(name) between 1 and 200), description text check (char_length(description) <= 4000),
  status text not null default 'aktivni' check (status in ('aktivni','archivovano')), created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);
create table public.simulation_scenarios (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, project_id uuid not null, name text not null check (char_length(name) between 1 and 200),
  params jsonb not null default '{}', plan jsonb, plan_refs jsonb not null default '[]', assumptions text check (char_length(assumptions) <= 8000), prepared_by text check (char_length(prepared_by) <= 200),
  validation text not null default 'neovereno' check (validation in ('neovereno','overeno')), validated_by uuid, validated_at timestamptz, validation_note text check (char_length(validation_note) <= 4000), parent_id uuid,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id), check (pg_column_size(plan) < 8000000),
  foreign key (project_id, organization_id) references public.simulation_projects(id, organization_id) on delete cascade
);
create table public.compute_workers (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null check (char_length(name) between 1 and 100), token_hash text not null unique,
  active boolean not null default true, engine text, cores int, last_seen_at timestamptz, created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.simulation_jobs (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, scenario_id uuid not null, engine text not null default 'fds', status text not null default 'ceka' check (status in ('ceka','bezi','dokonceno','chyba','zruseno')),
  fds_input text not null check (char_length(fds_input) <= 4000000), params jsonb not null default '{}', max_minutes int not null default 120 check (max_minutes between 1 and 10080), threads int not null default 2 check (threads between 1 and 64),
  worker_id uuid references public.compute_workers(id) on delete set null, engine_version text, progress numeric(6,3) not null default 0, sim_time numeric(12,3), log_tail text, error text, cancel_requested boolean not null default false,
  started_at timestamptz, heartbeat_at timestamptz, finished_at timestamptz, cpu_seconds numeric(14,2), created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (scenario_id, organization_id) references public.simulation_scenarios(id, organization_id) on delete cascade
);
create index simulation_jobs_queue on public.simulation_jobs(organization_id, status, created_at);
create table public.simulation_files (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, job_id uuid not null, name text not null check (char_length(name) <= 200), kind text not null check (kind in ('hrr','devc','slice','log','out')),
  meta jsonb not null default '{}', data bytea not null check (octet_length(data) <= 12000000), created_at timestamptz not null default now(), unique (job_id, name),
  foreign key (job_id, organization_id) references public.simulation_jobs(id, organization_id) on delete cascade
);
alter table public.documents add foreign key (asset_id, organization_id) references public.assets(id, organization_id) on delete set null (asset_id);
create index documents_asset on public.documents(asset_id) where asset_id is not null;
alter table public.evacuation_scenarios add column client_id uuid, add column profiles jsonb not null default '[]', add column result jsonb check (pg_column_size(result) < 6000000), add constraint evac_id_org unique (id, organization_id);

-- ============ FÁZE 5: PBŘ, výpočty, šablony, legislativa, reporty ============
create table public.pbr_projects (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, code text not null, name text not null check (char_length(name) between 1 and 200),
  object_type text not null check (object_type in ('nevyrobni','vyrobni','skladovy','rodinny_dum','bytovy_dum','administrativni','ubytovaci','verejna','zmena_stavby')), stage text check (char_length(stage) <= 100),
  author_name text check (char_length(author_name) <= 200), author_cert text check (char_length(author_cert) <= 100), inputs jsonb not null default '{}', due_on date,
  status text not null default 'koncept' check (status in ('koncept','rozpracovany','ke_schvaleni','schvaleny')), approved_by uuid, approved_at timestamptz, note text check (char_length(note) <= 4000), custom jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);
create table public.calculation_results (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, project_id uuid not null, definition text not null check (char_length(definition) <= 60), version text not null check (char_length(version) <= 20), label text check (char_length(label) <= 200),
  inputs jsonb not null, outputs jsonb not null, verified boolean not null default false, verified_by uuid, verified_at timestamptz, verify_note text check (char_length(verify_note) <= 2000), created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (project_id, organization_id) references public.pbr_projects(id, organization_id) on delete cascade
);
create table public.document_templates (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null check (char_length(name) between 1 and 200), category text not null default 'ostatni' check (char_length(category) <= 60),
  description text check (char_length(description) <= 1000), cover boolean not null default true, toc boolean not null default false, body text not null check (char_length(body) <= 200000), version int not null default 1,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.report_definitions (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, name text not null check (char_length(name) between 1 and 200), type text not null check (char_length(type) <= 60), params jsonb not null default '{}',
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.regulations (
  id uuid primary key default gen_random_uuid(), organization_id uuid references public.organizations(id) on delete cascade, kind text not null check (kind in ('zakon','narizeni','vyhlaska','norma','metodika','jine')), number text not null check (char_length(number) between 1 and 80), title text not null check (char_length(title) between 1 and 500),
  area text check (char_length(area) <= 100), issued_on date, effective_on date, status text not null default 'platny' check (status in ('platny','zruseny','pripravovany')), version int not null default 1, version_note text check (char_length(version_note) <= 1000), url text check (url is null or url ~ '^https?://'),
  modules text[] not null default '{}', obligations text check (char_length(obligations) <= 8000), note text check (char_length(note) <= 8000), checked_on date,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.regulation_favorites (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, regulation_id uuid not null references public.regulations(id) on delete cascade, note text check (char_length(note) <= 4000), created_at timestamptz not null default now(), primary key (user_id, regulation_id));
create table public.acknowledgements (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, document_id uuid not null, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, version int not null, created_at timestamptz not null default now(), unique (document_id, user_id, version),
  foreign key (document_id, organization_id) references public.documents(id, organization_id) on delete cascade
);

-- ============ FÁZE 6: zaměstnanci, academy, obchod ============
create table public.employees (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, building_id uuid, user_id uuid references auth.users(id) on delete set null,
  full_name text not null check (char_length(full_name) between 1 and 200), personal_no text check (char_length(personal_no) <= 40), email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'), phone text check (char_length(phone) <= 40),
  position text check (char_length(position) <= 120), department text check (char_length(department) <= 120), responsibilities text check (char_length(responsibilities) <= 4000), qualifications text check (char_length(qualifications) <= 4000), started_on date, ended_on date,
  status text not null default 'aktivni' check (status in ('aktivni','neaktivni')), custom jsonb not null default '{}', created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete set null (client_id)
);
create table public.courses (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, title text not null check (char_length(title) between 1 and 200), description text check (char_length(description) <= 4000), category text check (char_length(category) <= 100),
  validity_months int check (validity_months between 1 and 600), validity_source text check (char_length(validity_source) <= 300), pass_percent int not null default 80 check (pass_percent between 1 and 100), max_attempts int check (max_attempts between 1 and 100), status text not null default 'koncept' check (status in ('koncept','publikovany','archivovany')),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id)
);
create table public.course_lessons (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, course_id uuid not null, chapter text check (char_length(chapter) <= 200), title text not null check (char_length(title) between 1 and 200), body text check (char_length(body) <= 100000), video_url text check (video_url is null or video_url ~ '^https://'), sort int not null default 100,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id), foreign key (course_id, organization_id) references public.courses(id, organization_id) on delete cascade
);
create table public.course_questions (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, course_id uuid not null, question text not null check (char_length(question) between 1 and 1000), options text[] not null check (array_length(options,1) between 2 and 8), correct int[] not null check (array_length(correct,1) >= 1), sort int not null default 100,
  created_at timestamptz not null default now(), foreign key (course_id, organization_id) references public.courses(id, organization_id) on delete cascade
);
create table public.training_assignments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, course_id uuid not null, employee_id uuid not null, due_on date, status text not null default 'prideleno' check (status in ('prideleno','probiha','absolvovano','neuspech')),
  lessons_done uuid[] not null default '{}', score int, completed_on date, valid_until date, trainer text check (char_length(trainer) <= 200), manual boolean not null default false, note text check (char_length(note) <= 2000), created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (course_id, organization_id) references public.courses(id, organization_id) on delete cascade, foreign key (employee_id, organization_id) references public.employees(id, organization_id) on delete cascade
);
create index training_assignments_emp on public.training_assignments(employee_id);
create table public.training_attempts (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, assignment_id uuid not null, answers jsonb not null, score int not null, passed boolean not null, created_at timestamptz not null default now(),
  foreign key (assignment_id, organization_id) references public.training_assignments(id, organization_id) on delete cascade
);
create table public.certificates (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, assignment_id uuid not null unique, code text not null unique, employee_name text not null, course_title text not null, organization_name text not null, issued_on date not null default current_date, valid_until date, revoked_at timestamptz,
  foreign key (assignment_id, organization_id) references public.training_assignments(id, organization_id) on delete cascade
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, building_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200), service_type text check (char_length(service_type) <= 100), description text check (char_length(description) <= 8000),
  status text not null default 'poptavka' check (status in ('poptavka','nabidka','realizace','predano','fakturovano','uzavreno','ztraceno')), lead_name text check (char_length(lead_name) <= 200), lead_contact text check (char_length(lead_contact) <= 300), lead_source text check (char_length(lead_source) <= 100),
  price numeric(14,2) check (price >= 0), other_costs numeric(14,2) not null default 0 check (other_costs >= 0), hourly_cost numeric(10,2) check (hourly_cost >= 0), technician_id uuid references auth.users(id) on delete set null, start_on date, due_on date, outputs text check (char_length(outputs) <= 4000), internal_note text check (char_length(internal_note) <= 8000),
  custom jsonb not null default '{}', created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id), foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete set null (client_id)
);
alter table public.tasks add foreign key (job_id, organization_id) references public.jobs(id, organization_id) on delete set null (job_id);
create table public.time_entries (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, job_id uuid not null, user_id uuid not null default auth.uid() references auth.users(id), worked_on date not null default current_date, hours numeric(6,2) not null check (hours > 0 and hours <= 24), description text check (char_length(description) <= 1000), created_at timestamptz not null default now(),
  foreign key (job_id, organization_id) references public.jobs(id, organization_id) on delete cascade
);
create index time_entries_job on public.time_entries(job_id);
create table public.quotes (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid not null, building_id uuid, job_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200), status text not null default 'koncept' check (status in ('koncept','odeslana','prijata','odmitnuta','zrusena')),
  issued_on date not null default current_date, valid_until date, items jsonb not null default '[]', total_net numeric(14,2) not null default 0, total_vat numeric(14,2) not null default 0, total numeric(14,2) not null default 0, note text check (char_length(note) <= 4000), decided_by uuid, decided_at timestamptz, decision_note text check (char_length(decision_note) <= 2000),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete cascade, foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id), foreign key (job_id, organization_id) references public.jobs(id, organization_id) on delete set null (job_id)
);
create table public.contracts (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid not null, building_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200), scope text check (char_length(scope) <= 8000), status text not null default 'navrh' check (status in ('navrh','platna','ukoncena')),
  start_on date, end_on date, notice text check (char_length(notice) <= 300), price numeric(14,2) check (price >= 0), period text not null default 'rocne' check (period in ('jednorazove','mesicne','ctvrtletne','rocne')), note text check (char_length(note) <= 4000), created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete cascade, foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id)
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid not null, building_id uuid, job_id uuid, quote_id uuid, code text not null, title text not null check (char_length(title) between 1 and 200), status text not null default 'koncept' check (status in ('koncept','vystavena','castecne','uhrazena','stornovana')),
  issued_on date not null default current_date, taxable_on date, due_on date not null default (current_date + 14), items jsonb not null default '[]', total_net numeric(14,2) not null default 0, total_vat numeric(14,2) not null default 0, total numeric(14,2) not null default 0, paid numeric(14,2) not null default 0, note text check (char_length(note) <= 4000),
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (id, organization_id), unique (organization_id, code),
  foreign key (client_id, organization_id) references public.clients(id, organization_id), foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id), foreign key (job_id, organization_id) references public.jobs(id, organization_id) on delete set null (job_id), foreign key (quote_id, organization_id) references public.quotes(id, organization_id) on delete set null (quote_id)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, invoice_id uuid not null, amount numeric(14,2) not null check (amount <> 0), paid_on date not null default current_date, method text not null default 'prevod' check (method in ('prevod','hotovost','karta','jine')), note text check (char_length(note) <= 500), created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  foreign key (invoice_id, organization_id) references public.invoices(id, organization_id) on delete cascade
);

-- ============ Sdílené: komentáře, přílohy, oznámení ============
create table public.comments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, entity text not null, record_id uuid not null, body text not null check (char_length(body) between 1 and 8000), internal boolean not null default true, created_by uuid not null default auth.uid(), created_at timestamptz not null default now()
);
create index comments_record on public.comments(entity, record_id, created_at);
create table public.attachments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, client_id uuid, entity text not null, record_id uuid not null, kind text not null default 'soubor' check (kind in ('foto','soubor','model','podklad','logo','dukaz')),
  caption text check (char_length(caption) <= 500), storage_key text not null unique, file_name text not null check (char_length(file_name) <= 300), mime_type text not null check (char_length(mime_type) <= 120), size_bytes bigint not null check (size_bytes between 0 and 104857600), sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'), internal boolean not null default false,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (id, organization_id)
);
create index attachments_record on public.attachments(entity, record_id);
alter table public.models_3d add foreign key (attachment_id, organization_id) references public.attachments(id, organization_id);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, kind text not null, title text not null, body text, href text, dedupe text, read_at timestamptz, emailed_at timestamptz, created_at timestamptz not null default now()
);
create unique index notifications_dedupe on public.notifications(user_id, dedupe) where dedupe is not null;
create index notifications_user on public.notifications(user_id, organization_id, read_at, created_at desc);
create table public.notification_prefs (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, kind text not null, in_app boolean not null default true, email boolean not null default false, primary key (user_id, kind));

-- ============ FÁZE 7: integrace ============
create table public.integration_sources (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, client_id uuid, building_id uuid not null, kind text not null check (kind in ('iot','bms','eps')), name text not null check (char_length(name) between 1 and 200), token_hash text not null unique, active boolean not null default true, last_event_at timestamptz, last_state text, created_by uuid default auth.uid(), created_at timestamptz not null default now(), unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);
create table public.telemetry_events (
  id bigint generated always as identity primary key, organization_id uuid not null, client_id uuid, source_id uuid not null, asset_code text check (char_length(asset_code) <= 60), asset_id uuid, state text not null check (state in ('normal','porucha','poplach','udrzba','offline','mereni')), value numeric, unit text check (char_length(unit) <= 20), message text check (char_length(message) <= 500), occurred_at timestamptz not null default now(), received_at timestamptz not null default now(),
  foreign key (source_id, organization_id) references public.integration_sources(id, organization_id) on delete cascade
);
create index telemetry_source on public.telemetry_events(source_id, occurred_at desc);
create table public.calendar_tokens (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, organization_id uuid not null references public.organizations(id) on delete cascade, token_hash text not null unique, created_at timestamptz not null default now(), last_used_at timestamptz, primary key (user_id, organization_id));
create table public.rate_limits (key text primary key, n int not null, started_at timestamptz not null default now());
create table public.app_errors (id bigint generated always as identity primary key, organization_id uuid, user_id uuid, source text not null, message text not null, path text, created_at timestamptz not null default now());
create table public.platform_secrets (key text primary key, hash text not null);
