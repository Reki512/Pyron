-- PYRON · Fáze 1 – Core Platform
-- Multi-tenant model, role a oprávnění (RBAC), klienti, objekty (areál → budova → podlaží → místnost),
-- dokumenty s verzemi, evakuační scénáře, auditní log. Oprávnění se vynucují v databázi (RLS).
-- Kompatibilní se Supabase (auth.users, auth.uid(), role authenticated).

create extension if not exists pgcrypto;

-- ============ Profily ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 200),
  email text,
  created_at timestamptz not null default now()
);

-- ============ Organizace, role, oprávnění ============
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  ico text check (ico is null or ico ~ '^[0-9]{6,10}$'),
  address text check (char_length(address) <= 500),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.permissions (
  key text primary key,
  module text not null,
  label text not null
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade, -- null = systémová role
  key text not null check (key ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  description text,
  is_system boolean not null default false,
  sort int not null default 100,
  created_at timestamptz not null default now()
);
create unique index roles_org_key on public.roles (coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), key);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  ico text check (ico is null or ico ~ '^[0-9]{6,10}$'),
  dic text check (char_length(dic) <= 20),
  address text check (char_length(address) <= 500),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 40),
  note text check (char_length(note) <= 4000),
  archived_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.roles(id),
  client_id uuid, -- vyplněno = člen vidí jen data tohoto klienta (klientský přístup)
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete cascade
);
create index organization_members_user on public.organization_members(user_id);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  full_name text not null check (char_length(full_name) between 1 and 200),
  position text check (char_length(position) <= 120),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 40),
  created_at timestamptz not null default now(),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete cascade
);

-- ============ Pomocné funkce oprávnění (SECURITY DEFINER, pevná search_path) ============
create or replace function public.is_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m where m.organization_id = org and m.user_id = auth.uid())
$$;

create or replace function public.has_perm(org uuid, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from organization_members m
    join role_permissions rp on rp.role_id = m.role_id
    where m.organization_id = org and m.user_id = auth.uid() and rp.permission_key = perm)
$$;

-- Omezení klientského přístupu: člen s client_id vidí jen data svého klienta.
create or replace function public.client_scope_ok(org uuid, cli uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select m.client_id is null or m.client_id = cli
                   from organization_members m where m.organization_id = org and m.user_id = auth.uid()), false)
$$;

-- ============ Objekty: areál → budova → podlaží → místnost ============
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  address text check (char_length(address) <= 500),
  note text check (char_length(note) <= 4000),
  archived_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete cascade
);

create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  site_id uuid not null,
  client_id uuid, -- odvozeno z areálu triggerem
  name text not null check (char_length(name) between 1 and 200),
  address text check (char_length(address) <= 500),
  gps_lat numeric(9,6) check (gps_lat between -90 and 90),
  gps_lng numeric(9,6) check (gps_lng between -180 and 180),
  building_type text check (char_length(building_type) <= 80),
  purpose text check (char_length(purpose) <= 200),
  year_built int check (year_built between 1000 and 2100),
  floors_above int check (floors_above between 0 and 200),
  floors_below int check (floors_below between 0 and 50),
  floor_area_m2 numeric(12,2) check (floor_area_m2 >= 0),
  capacity_persons int check (capacity_persons >= 0),
  owner_name text check (char_length(owner_name) <= 200),
  manager_name text check (char_length(manager_name) <= 200),
  responsible_persons text check (char_length(responsible_persons) <= 1000),
  note text check (char_length(note) <= 4000),
  archived_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (site_id, organization_id) references public.sites(id, organization_id) on delete cascade
);
create index buildings_org on public.buildings(organization_id) where archived_at is null;

create table public.floors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  building_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  level int not null check (level between -50 and 200),
  height_m numeric(6,2) check (height_m > 0 and height_m < 50),
  area_m2 numeric(12,2) check (area_m2 >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (building_id, level),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  floor_id uuid not null,
  code text check (char_length(code) <= 40),
  name text not null check (char_length(name) between 1 and 200),
  purpose text check (char_length(purpose) <= 200),
  area_m2 numeric(12,2) check (area_m2 >= 0),
  capacity_persons int check (capacity_persons >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (floor_id, organization_id) references public.floors(id, organization_id) on delete cascade
);

-- ============ Dokumenty ============
create or replace function public.tags_text(t text[]) returns text language sql immutable parallel safe as $$ select coalesce(array_to_string(t, ' '), '') $$;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid,
  building_id uuid,
  category text not null default 'ostatni' check (category in (
    'pozarni_dokumentace','pbr','pozarni_kniha','pozarni_rad','poplachove_smernice','evakuacni_plan',
    'kontroly','revize','skoleni','provozni','certifikat','technicky_list','simulace','zavady','smlouva','foto','ostatni')),
  folder text not null default '' check (char_length(folder) <= 300),
  title text not null check (char_length(title) between 1 and 300),
  description text check (char_length(description) <= 4000),
  tags text[] not null default '{}',
  status text not null default 'koncept' check (status in ('koncept','rozpracovany','ke_schvaleni','schvaleny')),
  valid_until date,
  current_version int not null default 0,
  approved_by uuid,
  approved_at timestamptz,
  deleted_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(folder,'') || ' ' || public.tags_text(tags))
  ) stored,
  unique (id, organization_id),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete set null (building_id),
  foreign key (client_id, organization_id) references public.clients(id, organization_id) on delete set null (client_id)
);
create index documents_search on public.documents using gin(search);
create index documents_org on public.documents(organization_id, deleted_at);

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  document_id uuid not null,
  version int not null check (version >= 1),
  storage_key text not null,
  file_name text not null check (char_length(file_name) <= 300),
  mime_type text not null check (char_length(mime_type) <= 120),
  size_bytes bigint not null check (size_bytes >= 0 and size_bytes <= 104857600),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  note text check (char_length(note) <= 1000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (document_id, version),
  foreign key (document_id, organization_id) references public.documents(id, organization_id) on delete cascade
);

-- ============ Evakuační scénáře (orientační prototyp) ============
create table public.evacuation_scenarios (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  building_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  model jsonb not null default '{}'::jsonb,
  summary jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(model) < 5000000),
  foreign key (building_id, organization_id) references public.buildings(id, organization_id) on delete cascade
);

-- ============ Auditní log ============
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  old_data jsonb,
  new_data jsonb,
  changed_fields text[],
  reason text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index audit_logs_org on public.audit_logs(organization_id, created_at desc);
create index audit_logs_record on public.audit_logs(record_id, created_at desc);

-- ============ Triggery ============
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.building_client_from_site() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select s.client_id into new.client_id from sites s where s.id = new.site_id;
  return new;
end $$;

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; f text[]; org uuid; rid uuid;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old) - 'search'; end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new) - 'search'; end if;
  if tg_op = 'UPDATE' then
    select array_agg(k) into f from jsonb_object_keys(n) k
      where (o -> k) is distinct from (n -> k) and k not in ('updated_at');
    if f is null then return new; end if;
  end if;
  org := coalesce((n ->> 'organization_id')::uuid, (o ->> 'organization_id')::uuid);
  if tg_table_name = 'organizations' then org := coalesce((n->>'id')::uuid, (o->>'id')::uuid); end if;
  rid := coalesce((n ->> 'id')::uuid, (o ->> 'id')::uuid);
  insert into audit_logs(organization_id, table_name, record_id, action, old_data, new_data, changed_fields, reason, actor_id)
  values (org, tg_table_name, rid, tg_op, o, n, f, nullif(current_setting('pyron.change_reason', true), ''), auth.uid());
  return coalesce(new, old);
end $$;

-- Schválení dokumentu smí jen role s documents.approve; status se nedá obejít z klienta.
create or replace function public.guard_document_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'schvaleny' and (tg_op = 'INSERT' or old.status is distinct from 'schvaleny') then
    if not has_perm(new.organization_id, 'documents.approve') then
      raise exception 'Schválit dokument může jen role s oprávněním documents.approve' using errcode = '42501';
    end if;
    new.approved_by := auth.uid(); new.approved_at := now();
  elsif new.status <> 'schvaleny' then
    new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['clients','sites','buildings','floors','rooms','documents','evacuation_scenarios'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
  foreach t in array array['organizations','organization_members','roles','role_permissions','clients','contacts','sites','buildings','floors','rooms','documents','document_versions','evacuation_scenarios'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;
create trigger buildings_client before insert or update of site_id on public.buildings for each row execute function public.building_client_from_site();
create trigger documents_status before insert or update of status on public.documents for each row execute function public.guard_document_status();

-- ============ RPC (SECURITY DEFINER s kontrolou oprávnění) ============
create or replace function public.create_organization(p_name text, p_ico text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare org uuid; admin_role uuid;
begin
  if auth.uid() is null then raise exception 'Nepřihlášený uživatel' using errcode = '42501'; end if;
  insert into organizations(name, ico, created_by) values (p_name, nullif(p_ico,''), auth.uid()) returning id into org;
  select id into admin_role from roles where organization_id is null and key = 'org_admin';
  insert into organization_members(organization_id, user_id, role_id) values (org, auth.uid(), admin_role);
  return org;
end $$;

create or replace function public.add_member_by_email(p_org uuid, p_email text, p_role uuid, p_client uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not has_perm(p_org, 'members.manage') then raise exception 'Chybí oprávnění members.manage' using errcode = '42501'; end if;
  if not exists (select 1 from roles where id = p_role and (organization_id is null or organization_id = p_org)) then
    raise exception 'Neplatná role' using errcode = '22023'; end if;
  if (select key from roles where id = p_role) = 'super_admin' then raise exception 'Roli Super Admin nelze přidělit v organizaci' using errcode = '42501'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Uživatel s tímto e-mailem není registrován' using errcode = 'P0002'; end if;
  insert into organization_members(organization_id, user_id, role_id, client_id) values (p_org, uid, p_role, p_client)
    on conflict (organization_id, user_id) do update set role_id = excluded.role_id, client_id = excluded.client_id;
  return uid;
end $$;

-- Vrátí oprávnění aktuálního uživatele v organizaci (pro UI; vynucení je v RLS).
create or replace function public.my_permissions(p_org uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select rp.permission_key from organization_members m join role_permissions rp on rp.role_id = m.role_id
  where m.organization_id = p_org and m.user_id = auth.uid()
$$;

-- Členové organizace s e-maily (auth.users není přímo čitelná).
create or replace function public.org_members(p_org uuid)
returns table(user_id uuid, email text, full_name text, role_id uuid, role_name text, client_id uuid, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email, p.full_name, m.role_id, r.name, m.client_id, m.created_at
  from organization_members m join auth.users u on u.id = m.user_id
  left join profiles p on p.id = m.user_id join roles r on r.id = m.role_id
  where m.organization_id = p_org and is_member(p_org)
  order by u.email
$$;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.organization_members enable row level security;
alter table public.clients enable row level security;
alter table public.contacts enable row level security;
alter table public.sites enable row level security;
alter table public.buildings enable row level security;
alter table public.floors enable row level security;
alter table public.rooms enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.evacuation_scenarios enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_self on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_colleagues on public.profiles for select to authenticated using (exists (
  select 1 from organization_members a join organization_members b on a.organization_id = b.organization_id
  where a.user_id = auth.uid() and b.user_id = profiles.id));

create policy org_select on public.organizations for select to authenticated using (is_member(id));
create policy org_update on public.organizations for update to authenticated using (has_perm(id, 'org.manage')) with check (has_perm(id, 'org.manage'));
create policy org_delete on public.organizations for delete to authenticated using (has_perm(id, 'org.manage'));

create policy perm_select on public.permissions for select to authenticated using (true);

create policy roles_select on public.roles for select to authenticated using (organization_id is null or is_member(organization_id));
create policy roles_write on public.roles for insert to authenticated with check (organization_id is not null and not is_system and has_perm(organization_id, 'roles.manage'));
create policy roles_update on public.roles for update to authenticated using (organization_id is not null and not is_system and has_perm(organization_id, 'roles.manage')) with check (organization_id is not null and not is_system);
create policy roles_delete on public.roles for delete to authenticated using (organization_id is not null and not is_system and has_perm(organization_id, 'roles.manage'));

create policy rp_select on public.role_permissions for select to authenticated using (exists (select 1 from roles r where r.id = role_id));
create policy rp_write on public.role_permissions for insert to authenticated with check (exists (
  select 1 from roles r where r.id = role_id and r.organization_id is not null and not r.is_system and has_perm(r.organization_id, 'roles.manage')));
create policy rp_delete on public.role_permissions for delete to authenticated using (exists (
  select 1 from roles r where r.id = role_id and r.organization_id is not null and not r.is_system and has_perm(r.organization_id, 'roles.manage')));

create policy members_select on public.organization_members for select to authenticated using (is_member(organization_id));
create policy members_update on public.organization_members for update to authenticated
  using (has_perm(organization_id, 'members.manage')) with check (has_perm(organization_id, 'members.manage'));
create policy members_delete on public.organization_members for delete to authenticated
  using (has_perm(organization_id, 'members.manage') and user_id <> auth.uid());

-- Klienti, areály, budovy: čtení podle oprávnění + omezení klientského přístupu
create policy clients_select on public.clients for select to authenticated using (has_perm(organization_id, 'clients.read') and client_scope_ok(organization_id, id));
create policy clients_insert on public.clients for insert to authenticated with check (has_perm(organization_id, 'clients.write'));
create policy clients_update on public.clients for update to authenticated using (has_perm(organization_id, 'clients.write')) with check (has_perm(organization_id, 'clients.write'));
create policy clients_delete on public.clients for delete to authenticated using (has_perm(organization_id, 'clients.delete'));

create policy contacts_select on public.contacts for select to authenticated using (has_perm(organization_id, 'clients.read') and client_scope_ok(organization_id, client_id));
create policy contacts_insert on public.contacts for insert to authenticated with check (has_perm(organization_id, 'clients.write'));
create policy contacts_update on public.contacts for update to authenticated using (has_perm(organization_id, 'clients.write')) with check (has_perm(organization_id, 'clients.write'));
create policy contacts_delete on public.contacts for delete to authenticated using (has_perm(organization_id, 'clients.write'));

create policy sites_select on public.sites for select to authenticated using (has_perm(organization_id, 'objects.read') and client_scope_ok(organization_id, client_id));
create policy sites_insert on public.sites for insert to authenticated with check (has_perm(organization_id, 'objects.write'));
create policy sites_update on public.sites for update to authenticated using (has_perm(organization_id, 'objects.write')) with check (has_perm(organization_id, 'objects.write'));
create policy sites_delete on public.sites for delete to authenticated using (has_perm(organization_id, 'objects.delete'));

create policy buildings_select on public.buildings for select to authenticated using (has_perm(organization_id, 'objects.read') and client_scope_ok(organization_id, client_id));
create policy buildings_insert on public.buildings for insert to authenticated with check (has_perm(organization_id, 'objects.write'));
create policy buildings_update on public.buildings for update to authenticated using (has_perm(organization_id, 'objects.write')) with check (has_perm(organization_id, 'objects.write'));
create policy buildings_delete on public.buildings for delete to authenticated using (has_perm(organization_id, 'objects.delete'));

-- Podlaží a místnosti dědí viditelnost budovy (poddotaz podléhá RLS budov)
create policy floors_select on public.floors for select to authenticated using (exists (select 1 from buildings b where b.id = building_id));
create policy floors_insert on public.floors for insert to authenticated with check (has_perm(organization_id, 'objects.write'));
create policy floors_update on public.floors for update to authenticated using (has_perm(organization_id, 'objects.write')) with check (has_perm(organization_id, 'objects.write'));
create policy floors_delete on public.floors for delete to authenticated using (has_perm(organization_id, 'objects.write'));

create policy rooms_select on public.rooms for select to authenticated using (exists (select 1 from floors f where f.id = floor_id));
create policy rooms_insert on public.rooms for insert to authenticated with check (has_perm(organization_id, 'objects.write'));
create policy rooms_update on public.rooms for update to authenticated using (has_perm(organization_id, 'objects.write')) with check (has_perm(organization_id, 'objects.write'));
create policy rooms_delete on public.rooms for delete to authenticated using (has_perm(organization_id, 'objects.write'));

create policy documents_select on public.documents for select to authenticated using (
  has_perm(organization_id, 'documents.read')
  and (client_id is null or client_scope_ok(organization_id, client_id))
  and (building_id is null or exists (select 1 from buildings b where b.id = building_id))
  and (client_id is not null or building_id is not null or client_scope_ok(organization_id, null)));
create policy documents_insert on public.documents for insert to authenticated with check (has_perm(organization_id, 'documents.write'));
create policy documents_update on public.documents for update to authenticated using (has_perm(organization_id, 'documents.write')) with check (has_perm(organization_id, 'documents.write'));
create policy documents_delete on public.documents for delete to authenticated using (has_perm(organization_id, 'documents.delete'));

create policy docver_select on public.document_versions for select to authenticated using (exists (select 1 from documents d where d.id = document_id));
create policy docver_insert on public.document_versions for insert to authenticated with check (has_perm(organization_id, 'documents.write'));

create policy evac_select on public.evacuation_scenarios for select to authenticated using (exists (select 1 from buildings b where b.id = building_id) and has_perm(organization_id, 'simulations.read'));
create policy evac_insert on public.evacuation_scenarios for insert to authenticated with check (has_perm(organization_id, 'simulations.run'));
create policy evac_update on public.evacuation_scenarios for update to authenticated using (has_perm(organization_id, 'simulations.run')) with check (has_perm(organization_id, 'simulations.run'));
create policy evac_delete on public.evacuation_scenarios for delete to authenticated using (has_perm(organization_id, 'simulations.run'));

create policy audit_select on public.audit_logs for select to authenticated using (organization_id is not null and has_perm(organization_id, 'audit.read'));

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;
revoke insert, update, delete on public.permissions from authenticated;
grant execute on all functions in schema public to authenticated;

-- ============ Výchozí oprávnění a systémové role ============
insert into public.permissions(key, module, label) values
  ('org.manage','organizace','Správa organizace'),
  ('members.manage','organizace','Správa uživatelů'),
  ('roles.manage','organizace','Správa rolí'),
  ('audit.read','organizace','Čtení auditní historie'),
  ('clients.read','klienti','Čtení klientů'),
  ('clients.write','klienti','Vytváření a úprava klientů'),
  ('clients.delete','klienti','Mazání klientů'),
  ('objects.read','objekty','Čtení objektů'),
  ('objects.write','objekty','Vytváření a úprava objektů'),
  ('objects.delete','objekty','Mazání objektů'),
  ('objects.export','objekty','Export objektů'),
  ('documents.read','dokumenty','Čtení dokumentů'),
  ('documents.write','dokumenty','Nahrávání a úprava dokumentů'),
  ('documents.delete','dokumenty','Trvalé mazání dokumentů'),
  ('documents.approve','dokumenty','Schvalování dokumentů'),
  ('documents.export','dokumenty','Hromadné stahování'),
  ('simulations.read','simulace','Prohlížení simulací'),
  ('simulations.run','simulace','Vytváření a spouštění simulací');

insert into public.roles(organization_id, key, name, description, is_system, sort) values
  (null,'super_admin','Super Admin','Správa celé platformy (nepřiděluje se v organizaci)',true,1),
  (null,'org_admin','Organization Admin','Správa organizace',true,2),
  (null,'fire_specialist','Fire Safety Specialist','Odborná požární ochrana',true,3),
  (null,'engineer','Engineer','Projektování a simulace',true,4),
  (null,'technician','Technician','Kontroly a revize',true,5),
  (null,'facility_manager','Facility Manager','Správa objektů',true,6),
  (null,'employee','Employee','Školení a přidělené úkoly',true,7),
  (null,'client','Client','Přístup ke klientským datům',true,8),
  (null,'auditor','Auditor','Omezený kontrolní přístup',true,9),
  (null,'viewer','Viewer','Pouze čtení',true,10);

insert into public.role_permissions(role_id, permission_key)
select r.id, p.key from public.roles r join public.permissions p on (
  (r.key in ('super_admin','org_admin'))
  or (r.key = 'fire_specialist' and p.key in ('audit.read','clients.read','clients.write','objects.read','objects.write','objects.export','documents.read','documents.write','documents.approve','documents.export','simulations.read','simulations.run'))
  or (r.key = 'engineer' and p.key in ('clients.read','objects.read','objects.write','objects.export','documents.read','documents.write','simulations.read','simulations.run'))
  or (r.key = 'technician' and p.key in ('clients.read','objects.read','documents.read','documents.write','simulations.read'))
  or (r.key = 'facility_manager' and p.key in ('clients.read','objects.read','objects.write','documents.read','documents.write','simulations.read'))
  or (r.key = 'employee' and p.key in ('objects.read','documents.read'))
  or (r.key = 'client' and p.key in ('clients.read','objects.read','documents.read','simulations.read'))
  or (r.key = 'auditor' and p.key in ('audit.read','clients.read','objects.read','documents.read','simulations.read'))
  or (r.key = 'viewer' and p.key in ('clients.read','objects.read','documents.read','simulations.read'))
);
