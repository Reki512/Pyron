-- PYRON · logika modulů: triggery, stavové procesy, RPC, RLS, oprávnění a výchozí data.

-- ============ Oprávnění ============
insert into public.permissions(key, module, label) values
 ('assets.read','zarizeni','Čtení zařízení'),('assets.write','zarizeni','Vytváření a úprava zařízení'),('assets.delete','zarizeni','Mazání zařízení'),
 ('inspections.read','kontroly','Čtení kontrol a revizí'),('inspections.write','kontroly','Plánování a provádění kontrol'),('inspections.approve','kontroly','Schvalování protokolů'),('inspections.delete','kontroly','Mazání kontrol'),
 ('defects.read','zavady','Čtení závad'),('defects.write','zavady','Evidence a řešení závad'),('defects.approve','zavady','Uzavírání závad'),('defects.delete','zavady','Mazání závad'),
 ('risks.read','rizika','Čtení rizik'),('risks.write','rizika','Hodnocení rizik'),('risks.approve','rizika','Odborné schválení rizik'),('risks.delete','rizika','Mazání rizik'),
 ('tasks.read','ukoly','Čtení úkolů a kalendáře'),('tasks.write','ukoly','Správa úkolů a událostí'),('tasks.delete','ukoly','Mazání úkolů a událostí'),
 ('incidents.read','incidenty','Čtení incidentů a cvičení'),('incidents.write','incidenty','Evidence incidentů a cvičení'),('incidents.delete','incidenty','Mazání incidentů a cvičení'),
 ('plans.read','pudorysy','Prohlížení půdorysů, 3D a BIM'),('plans.write','pudorysy','Úprava půdorysů, 3D a BIM'),('plans.delete','pudorysy','Mazání půdorysů a modelů'),
 ('materials.read','materialy','Čtení materiálové knihovny'),('materials.write','materialy','Úprava materiálové knihovny'),('materials.approve','materialy','Ověřování materiálových údajů'),('materials.delete','materialy','Mazání materiálů'),
 ('simulations.approve','simulace','Odborné ověření simulací'),
 ('pbr.read','pbr','Čtení PBŘ projektů'),('pbr.write','pbr','Zpracování PBŘ'),('pbr.approve','pbr','Schvalování PBŘ a ověření výpočtů'),('pbr.delete','pbr','Mazání PBŘ projektů'),
 ('regulations.read','legislativa','Čtení legislativy'),('regulations.write','legislativa','Správa legislativy'),('regulations.delete','legislativa','Mazání předpisů'),
 ('templates.read','sablony','Čtení šablon dokumentů'),('templates.write','sablony','Správa šablon dokumentů'),('templates.delete','sablony','Mazání šablon'),
 ('reports.read','reporty','Vytváření a export reportů'),('reports.write','reporty','Ukládání definic reportů'),('reports.delete','reporty','Mazání definic reportů'),
 ('employees.read','zamestnanci','Čtení zaměstnanců'),('employees.write','zamestnanci','Správa zaměstnanců'),('employees.delete','zamestnanci','Mazání zaměstnanců'),
 ('academy.read','academy','Přehled školení'),('academy.write','academy','Správa kurzů a přidělování'),('academy.delete','academy','Mazání kurzů'),
 ('crm.read','obchod','Čtení zakázek a smluv'),('crm.write','obchod','Správa zakázek a smluv'),('crm.delete','obchod','Mazání zakázek a smluv'),
 ('quotes.read','nabidky','Čtení cenových nabídek'),('quotes.write','nabidky','Správa cenových nabídek'),('quotes.delete','nabidky','Mazání nabídek'),
 ('finance.read','finance','Čtení faktur a plateb'),('finance.write','finance','Správa faktur a plateb'),('finance.delete','finance','Mazání konceptů faktur'),
 ('integrations.manage','integrace','Správa integrací a výpočetních workerů'),
 ('billing.manage','organizace','Správa předplatného')
on conflict (key) do nothing;

insert into public.role_permissions(role_id, permission_key)
select r.id, p.key from public.roles r join public.permissions p on r.organization_id is null and (
  r.key in ('super_admin','org_admin')
  or (r.key = 'fire_specialist' and (p.module in ('zarizeni','kontroly','zavady','rizika','ukoly','incidenty','pudorysy','materialy','pbr','legislativa','sablony','reporty','academy','simulace') or p.key in ('employees.read','employees.write','crm.read','quotes.read')))
  or (r.key = 'engineer' and p.key in ('assets.read','inspections.read','defects.read','risks.read','tasks.read','tasks.write','incidents.read','plans.read','plans.write','plans.delete','materials.read','materials.write','pbr.read','pbr.write','regulations.read','regulations.write','templates.read','templates.write','reports.read','reports.write'))
  or (r.key = 'technician' and p.key in ('assets.read','assets.write','inspections.read','inspections.write','defects.read','defects.write','risks.read','tasks.read','tasks.write','incidents.read','incidents.write','plans.read','materials.read','regulations.read','templates.read','reports.read','crm.read'))
  or (r.key = 'facility_manager' and p.key in ('assets.read','assets.write','inspections.read','defects.read','defects.write','risks.read','tasks.read','tasks.write','incidents.read','incidents.write','plans.read','regulations.read','reports.read','employees.read','academy.read'))
  or (r.key = 'employee' and p.key in ('regulations.read'))
  or (r.key = 'client' and p.key in ('assets.read','inspections.read','defects.read','risks.read','incidents.read','plans.read','reports.read','quotes.read','finance.read'))
  or (r.key = 'auditor' and p.key like '%.read')
  or (r.key = 'viewer' and p.key in ('assets.read','inspections.read','defects.read','risks.read','tasks.read','incidents.read','plans.read','materials.read','regulations.read','templates.read','reports.read'))
) on conflict do nothing;

-- Oprávnění k polymorfním záznamům (komentáře, přílohy)
create or replace function public.entity_perm(e text, a text) returns text language sql immutable set search_path = public as $$
  select case
    when e = 'organizations' then 'org.manage'
    when e in ('simulation_projects','simulation_scenarios','simulation_jobs','evacuation_scenarios') then case when a = 'read' then 'simulations.read' else 'simulations.run' end
    else (case
      when e = 'clients' then 'clients' when e in ('buildings','sites','floors','rooms') then 'objects' when e = 'documents' then 'documents'
      when e = 'assets' then 'assets' when e in ('inspections','inspection_templates') then 'inspections' when e = 'defects' then 'defects' when e in ('risks','risk_library') then 'risks'
      when e in ('tasks','calendar_events') then 'tasks' when e in ('incidents','evacuation_drills') then 'incidents' when e in ('floor_plans','models_3d','fire_compartments') then 'plans'
      when e = 'materials' then 'materials' when e = 'pbr_projects' then 'pbr' when e = 'regulations' then 'regulations' when e = 'document_templates' then 'templates'
      when e = 'employees' then 'employees' when e in ('courses','training_assignments') then 'academy' when e in ('jobs','contracts') then 'crm' when e = 'quotes' then 'quotes' when e = 'invoices' then 'finance'
      else 'neznamy' end) || '.' || a end $$;

-- ============ Dědění klienta z rodiče ============
create or replace function public.client_from_parent() returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := (to_jsonb(new) ->> tg_argv[1])::uuid; cid uuid;
begin execute format('select client_id from public.%I where id = $1', tg_argv[0]) into cid using pid; new.client_id := cid; return new; end $$;

do $$ declare t text; r record; begin
  foreach t in array array['assets','inspections','incidents','evacuation_drills','defects','risks','tasks','calendar_events','fire_compartments','floor_plans','models_3d','simulation_projects','pbr_projects','employees','jobs','quotes','contracts','invoices','integration_sources','evacuation_scenarios'] loop
    execute format('create trigger a_client before insert or update of building_id, client_id on public.%I for each row execute function public.client_from_building()', t);
  end loop;
  for r in select * from (values ('asset_events','assets','asset_id'),('inspection_assets','inspections','inspection_id'),('risk_measures','risks','risk_id'),('risk_assessments','risks','risk_id'),('plan_versions','floor_plans','plan_id'),('bim_elements','models_3d','model_id'),
    ('simulation_scenarios','simulation_projects','project_id'),('simulation_jobs','simulation_scenarios','scenario_id'),('simulation_files','simulation_jobs','job_id'),('calculation_results','pbr_projects','project_id'),('training_assignments','employees','employee_id'),('payments','invoices','invoice_id'),('telemetry_events','integration_sources','source_id'),('acknowledgements','documents','document_id')) v(c,p,k) loop
    execute format('create trigger a_client before insert or update of %I, client_id on public.%I for each row execute function public.client_from_parent(%L,%L)', r.k, r.c, r.p, r.k);
  end loop;
  foreach t in array array['assets','inspection_templates','inspections','incidents','evacuation_drills','defects','risk_methods','risk_library','risks','tasks','calendar_events','fire_compartments','floor_plans','models_3d','materials','simulation_projects','simulation_scenarios','pbr_projects','document_templates','report_definitions','regulations','employees','courses','course_lessons','training_assignments','jobs','quotes','contracts','invoices','subscriptions','subscription_plans','inspection_assets'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
  foreach t in array array['assets','asset_categories','asset_events','inspection_templates','inspections','inspection_assets','incidents','evacuation_drills','defects','risk_methods','risk_library','risks','risk_measures','tasks','calendar_events','fire_compartments','floor_plans','models_3d','materials','simulation_projects','simulation_scenarios','compute_workers','pbr_projects','calculation_results','document_templates','report_definitions','regulations','employees','courses','course_lessons','course_questions','training_assignments','jobs','time_entries','quotes','contracts','invoices','payments','attachments','integration_sources','subscriptions','custom_fields','document_categories'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;
create trigger simulation_jobs_audit after insert or delete or update of status, cancel_requested on public.simulation_jobs for each row execute function public.audit_row();
update public.evacuation_scenarios e set client_id = b.client_id from public.buildings b where b.id = e.building_id;

-- Přesun budovy k jinému klientovi: přepočet client_id ve všech navázaných záznamech
create or replace function public.building_client_changed() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.client_id is distinct from old.client_id then
    foreach t in array array['assets','inspections','incidents','evacuation_drills','defects','risks','fire_compartments','floor_plans','models_3d','simulation_projects','pbr_projects','integration_sources','evacuation_scenarios','documents'] loop
      execute format('update public.%I set client_id = $1 where building_id = $2', t) using new.client_id, new.id; end loop;
    update asset_events e set client_id = new.client_id from assets a where a.id = e.asset_id and a.building_id = new.id;
    update inspection_assets e set client_id = new.client_id from inspections a where a.id = e.inspection_id and a.building_id = new.id;
    update risk_measures e set client_id = new.client_id from risks a where a.id = e.risk_id and a.building_id = new.id;
    update risk_assessments e set client_id = new.client_id from risks a where a.id = e.risk_id and a.building_id = new.id;
    update plan_versions e set client_id = new.client_id from floor_plans a where a.id = e.plan_id and a.building_id = new.id;
    update bim_elements e set client_id = new.client_id from models_3d a where a.id = e.model_id and a.building_id = new.id;
    update calculation_results e set client_id = new.client_id from pbr_projects a where a.id = e.project_id and a.building_id = new.id;
    update simulation_scenarios e set client_id = new.client_id from simulation_projects a where a.id = e.project_id and a.building_id = new.id;
    update simulation_jobs j set client_id = new.client_id from simulation_scenarios e, simulation_projects a where j.scenario_id = e.id and a.id = e.project_id and a.building_id = new.id;
    update simulation_files f set client_id = new.client_id from simulation_jobs j, simulation_scenarios e, simulation_projects a where f.job_id = j.id and j.scenario_id = e.id and a.id = e.project_id and a.building_id = new.id;
  end if;
  return new;
end $$;
create trigger buildings_client_changed after update on public.buildings for each row execute function public.building_client_changed();

-- ============ Číselné řady ============
do $$ declare r record; begin
  for r in select * from (values ('assets','ZAR'),('inspections','KON'),('defects','ZAV'),('risks','RIZ'),('incidents','INC'),('evacuation_drills','CVI'),('pbr_projects','PBR'),('jobs','ZAK'),('quotes','NAB'),('contracts','SML'),('invoices','FV')) v(t,p) loop
    execute format('create trigger b_code before insert on public.%I for each row execute function public.assign_code(%L)', r.t, r.p); end loop;
end $$;

-- ============ Oznámení ============
create or replace function public.notify_user(p_org uuid, p_user uuid, p_kind text, p_title text, p_body text, p_href text, p_dedupe text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  if not exists (select 1 from organization_members where organization_id = p_org and user_id = p_user) then return; end if;
  if exists (select 1 from notification_prefs where user_id = p_user and kind = p_kind and not in_app and not email) then return; end if;
  insert into notifications(organization_id, user_id, kind, title, body, href, dedupe) values (p_org, p_user, p_kind, left(p_title, 300), left(p_body, 1000), p_href, p_dedupe) on conflict do nothing;
end $$;
create or replace function public.notify_perm(p_org uuid, p_perm text, p_kind text, p_title text, p_body text, p_href text, p_dedupe text default null) returns void language plpgsql security definer set search_path = public as $$
declare u uuid; begin
  if not plan_allows(p_org, p_perm) then return; end if;
  for u in select m.user_id from organization_members m where m.organization_id = p_org and m.client_id is null and exists (select 1 from role_permissions rp where rp.role_id = m.role_id and rp.permission_key = p_perm)
    and m.user_id is distinct from auth.uid() loop
    perform notify_user(p_org, u, p_kind, p_title, p_body, p_href, p_dedupe); end loop;
end $$;

create or replace function public.notify_client(p_org uuid, p_client uuid, p_kind text, p_title text, p_body text, p_href text) returns void language sql security definer set search_path = public as $$
  select notify_user(p_org, m.user_id, p_kind, p_title, p_body, p_href) from organization_members m where m.organization_id = p_org and m.client_id = p_client $$;
create or replace function public.notify_changes() returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end; me uuid := auth.uid(); org uuid := new.organization_id; who uuid;
begin
  if tg_table_name = 'tasks' then
    who := (n->>'assignee_id')::uuid;
    if who is not null and who is distinct from me and (o is null or o->>'assignee_id' is distinct from n->>'assignee_id') then perform notify_user(org, who, 'ukol', 'Přidělený úkol: ' || (n->>'title'), null, '/ukoly/' || (n->>'id')); end if;
  elsif tg_table_name = 'inspections' then
    who := (n->>'assignee_id')::uuid;
    if who is not null and who is distinct from me and (o is null or o->>'assignee_id' is distinct from n->>'assignee_id') then perform notify_user(org, who, 'kontrola', 'Přidělená kontrola: ' || (n->>'title'), 'Termín ' || to_char((n->>'planned_on')::date,'FMDD. FMMM. YYYY'), '/kontroly/' || (n->>'id')); end if;
    if o is not null and n->>'status' = 'ke_schvaleni' and o->>'status' <> 'ke_schvaleni' then perform notify_perm(org, 'inspections.approve', 'schvaleni', 'Protokol ke schválení: ' || (n->>'title'), n->>'code', '/kontroly/' || (n->>'id')); end if;
  elsif tg_table_name = 'defects' then
    who := (n->>'assignee_id')::uuid;
    if o is null then perform notify_perm(org, 'defects.approve', 'zavada', 'Nová závada: ' || (n->>'title'), 'Závažnost: ' || case n->>'severity' when 'nizka' then 'nízká' when 'stredni' then 'střední' when 'vysoka' then 'vysoká' when 'kriticka' then 'kritická' else n->>'severity' end, '/zavady/' || (n->>'id')); end if;
    if who is not null and who is distinct from me and (o is null or o->>'assignee_id' is distinct from n->>'assignee_id') then perform notify_user(org, who, 'zavada', 'Přidělená závada: ' || (n->>'title'), null, '/zavady/' || (n->>'id')); end if;
    if o is not null and n->>'status' = 'k_overeni' and o->>'status' <> 'k_overeni' then perform notify_perm(org, 'defects.approve', 'schvaleni', 'Závada k ověření: ' || (n->>'title'), n->>'code', '/zavady/' || (n->>'id')); end if;
  elsif tg_table_name = 'documents' then
    if o is not null and n->>'status' = 'schvaleny' and o->>'status' <> 'schvaleny' and n->>'client_id' is not null then perform notify_client(org, (n->>'client_id')::uuid, 'dokument', 'Nový schválený dokument: ' || (n->>'title'), 'Potvrďte prosím, že jste se s ním seznámili.', '/dokumenty/' || (n->>'id')); end if;
    if n->>'status' = 'ke_schvaleni' and (o is null or o->>'status' <> 'ke_schvaleni') then perform notify_perm(org, 'documents.approve', 'schvaleni', 'Dokument ke schválení: ' || (n->>'title'), null, '/dokumenty/' || (n->>'id')); end if;
    if o is not null and (n->>'current_version')::int > (o->>'current_version')::int and (n->>'created_by')::uuid is distinct from me then perform notify_user(org, (n->>'created_by')::uuid, 'dokument', 'Nová verze dokumentu: ' || (n->>'title'), 'Verze ' || (n->>'current_version'), '/dokumenty/' || (n->>'id')); end if;
  elsif tg_table_name = 'risks' then
    if o is not null and n->>'status' = 'ke_schvaleni' and o->>'status' <> 'ke_schvaleni' then perform notify_perm(org, 'risks.approve', 'schvaleni', 'Riziko ke schválení: ' || (n->>'title'), n->>'code', '/rizika/' || (n->>'id')); end if;
  elsif tg_table_name = 'simulation_jobs' then
    if o is not null and n->>'status' <> o->>'status' and n->>'status' in ('dokonceno','chyba') then
      perform notify_user(org, (n->>'created_by')::uuid, 'simulace', case when n->>'status' = 'dokonceno' then 'Simulace dokončena' else 'Chyba výpočtu simulace' end, n->>'error', '/studio/pozar/uloha/' || (n->>'id')); end if;
  elsif tg_table_name = 'jobs' then
    who := (n->>'technician_id')::uuid;
    if who is not null and who is distinct from me and (o is null or o->>'technician_id' is distinct from n->>'technician_id') then perform notify_user(org, who, 'zakazka', 'Přidělená zakázka: ' || (n->>'title'), n->>'code', '/zakazky/' || (n->>'id')); end if;
  elsif tg_table_name = 'quotes' then
    if o is not null and n->>'status' <> o->>'status' and n->>'status' in ('prijata','odmitnuta') then perform notify_user(org, (n->>'created_by')::uuid, 'zakazka', 'Nabídka ' || (n->>'code') || case when n->>'status' = 'prijata' then ' přijata' else ' odmítnuta' end, n->>'decision_note', '/nabidky/' || (n->>'id')); end if;
    if n->>'status' = 'odeslana' and (o is null or o->>'status' <> 'odeslana') then perform notify_client(org, (n->>'client_id')::uuid, 'zakazka', 'Nová nabídka: ' || (n->>'title'), 'Prohlédněte si ji a potvrďte nebo odmítněte.', '/portal/nabidky/' || (n->>'id')); end if;
  elsif tg_table_name = 'invoices' then
    if n->>'status' = 'vystavena' and (o is null or o->>'status' <> 'vystavena') then perform notify_client(org, (n->>'client_id')::uuid, 'zakazka', 'Nová faktura ' || (n->>'code'), 'Splatnost ' || to_char((n->>'due_on')::date,'FMDD. FMMM. YYYY'), '/portal/faktury'); end if;
  elsif tg_table_name = 'training_assignments' then
    if o is null then perform notify_user(org, (select user_id from employees where id = (n->>'employee_id')::uuid), 'skoleni', 'Přidělené školení: ' || (select title from courses where id = (n->>'course_id')::uuid), null, '/moje-skoleni/' || (n->>'id')); end if;
  elsif tg_table_name = 'comments' then
    if not new.internal and exists (select 1 from organization_members where organization_id = org and user_id = me and client_id is not null) then
      perform notify_perm(org, entity_perm(new.entity, 'write'), 'zakazka', 'Zpráva od klienta', left(new.body, 200), case new.entity when 'clients' then '/klienti/' || new.record_id when 'defects' then '/zavady/' || new.record_id when 'quotes' then '/nabidky/' || new.record_id when 'inspections' then '/kontroly/' || new.record_id when 'documents' then '/dokumenty/' || new.record_id else '/oznameni' end);
    elsif not new.internal then
      perform notify_user(org, m.user_id, 'zakazka', 'Nová zpráva od správce požární ochrany', left(new.body, 200), '/portal/zpravy') from organization_members m where m.organization_id = org and m.client_id = new.client_id;
    end if;
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['tasks','inspections','defects','documents','risks','simulation_jobs','jobs','quotes','invoices','training_assignments','comments'] loop
    execute format('create trigger z_notify after insert or update on public.%I for each row execute function public.notify_changes()', t); end loop;
end $$;

-- ============ Stavové procesy ============
create trigger c_guard before insert or update on public.inspections for each row execute function public.guard_transition('inspections','{"naplanovano":["probiha"],"probiha":["ke_schvaleni","naplanovano"],"ke_schvaleni":["dokonceno","probiha"],"dokonceno":["archivovano"],"archivovano":["dokonceno"]}','["dokonceno"]');
create trigger c_guard before insert or update on public.defects for each row execute function public.guard_transition('defects','{"nova":["posouzena","pridelena"],"posouzena":["pridelena","nova"],"pridelena":["v_reseni","posouzena"],"v_reseni":["k_overeni","pridelena"],"k_overeni":["odstranena","v_reseni"],"odstranena":["uzavrena","v_reseni"],"uzavrena":["v_reseni"]}','["uzavrena"]');
create trigger c_guard before insert or update on public.risks for each row execute function public.guard_transition('risks','{"navrh":["ke_schvaleni"],"ke_schvaleni":["schvaleno","navrh"],"schvaleno":["navrh","archivovano"],"archivovano":["navrh"]}','["schvaleno"]');
create trigger c_guard before insert or update on public.pbr_projects for each row execute function public.guard_transition('pbr','{"koncept":["rozpracovany"],"rozpracovany":["ke_schvaleni","koncept"],"ke_schvaleni":["schvaleny","rozpracovany"],"schvaleny":["rozpracovany"]}','["schvaleny"]');

create or replace function public.inspection_before() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.template_id is not null and (new.checklist is null or new.checklist = '[]') then select items, kind into new.checklist, new.kind from inspection_templates where id = new.template_id and organization_id = new.organization_id; end if;
    return new;
  end if;
  if old.status in ('dokonceno','archivovano') and new.status = old.status and (new.answers, new.result, new.summary, new.checklist, new.signature) is distinct from (old.answers, old.result, old.summary, old.checklist, old.signature) then
    raise exception 'Dokončený protokol nelze měnit' using errcode = '22023'; end if;
  if new.status is distinct from old.status then
    if new.status = 'probiha' and new.started_at is null then new.started_at := now(); end if;
    if new.status = 'ke_schvaleni' then
      if new.result is null then raise exception 'Před odesláním ke schválení vyplňte výsledek kontroly' using errcode = '22023'; end if;
      if new.signed_name is null then raise exception 'Před odesláním ke schválení protokol potvrďte jménem' using errcode = '22023'; end if;
      new.finished_at := now(); end if;
    if new.status = 'dokonceno' and old.status = 'ke_schvaleni' then new.approved_by := auth.uid(); new.approved_at := now(); end if;
    if new.status in ('probiha','naplanovano') then new.approved_by := null; new.approved_at := null; end if;
  end if;
  if new.signed_name is distinct from old.signed_name then new.signed_by := auth.uid(); new.signed_at := case when new.signed_name is null then null else now() end; end if;
  return new;
end $$;
create trigger d_logic before insert or update on public.inspections for each row execute function public.inspection_before();

create or replace function public.inspection_done() returns trigger language plpgsql security definer set search_path = public as $$
declare tm int; d date := coalesce(new.finished_at, now())::date;
begin
  if new.status = 'dokonceno' and old.status = 'ke_schvaleni' then
    select interval_months into tm from inspection_templates where id = new.template_id;
    insert into asset_events(organization_id, asset_id, kind, happened_on, description, performed_by, inspection_id)
      select ia.organization_id, ia.asset_id, case when new.kind = 'servis' then 'servis' else 'kontrola' end, d, new.title || ' (' || new.code || '): ' || coalesce(ia.result, new.result) || coalesce(' – ' || ia.note, ''), new.signed_name, new.id
      from inspection_assets ia where ia.inspection_id = new.id and ia.result is distinct from 'nekontrolovano';
    update assets a set last_inspection_on = d,
      next_inspection_on = coalesce(new.valid_until, case when coalesce(a.inspection_interval_months, tm) is not null then (d + make_interval(months => coalesce(a.inspection_interval_months, tm)))::date end)
      from inspection_assets ia where ia.inspection_id = new.id and ia.asset_id = a.id and ia.result is distinct from 'nekontrolovano';
  end if;
  return new;
end $$;
create trigger y_done after update on public.inspections for each row execute function public.inspection_done();

create or replace function public.asset_logic() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_when = 'BEFORE' then
    if new.status = 'vyrazeno' and new.retired_on is null then new.retired_on := current_date; end if;
    if new.status <> 'vyrazeno' then new.retired_on := null; new.retired_reason := null; end if;
    if tg_op = 'INSERT' and new.next_inspection_on is null and new.inspection_interval_months is not null and coalesce(new.last_inspection_on, new.installed_on) is not null then
      new.next_inspection_on := (coalesce(new.last_inspection_on, new.installed_on) + make_interval(months => new.inspection_interval_months))::date; end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into asset_events(organization_id, asset_id, kind, description) values (new.organization_id, new.id, case when new.status = 'vyrazeno' then 'vyrazeni' else 'zmena_stavu' end, 'Stav změněn: ' || old.status || ' → ' || new.status || coalesce('. ' || new.retired_reason, '')); end if;
  if (new.building_id, new.room_id) is distinct from (old.building_id, old.room_id) then
    insert into asset_events(organization_id, asset_id, kind, description) values (new.organization_id, new.id, 'premisteni', 'Změna umístění'); end if;
  return new;
end $$;
create trigger d_logic before insert or update on public.assets for each row execute function public.asset_logic();
create trigger y_logic after update on public.assets for each row execute function public.asset_logic();

create or replace function public.defect_logic() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'pridelena' and new.assignee_id is null then raise exception 'Nejdřív vyberte odpovědnou osobu' using errcode = '22023'; end if;
    if new.status = 'odstranena' then new.resolved_on := coalesce(new.resolved_on, current_date); end if;
    if new.status = 'uzavrena' then new.closed_by := auth.uid(); new.closed_at := now(); else new.closed_by := null; new.closed_at := null; end if;
    if new.status in ('nova','posouzena','pridelena','v_reseni') then new.resolved_on := null; end if;
  end if; return new;
end $$;
create trigger d_logic before update on public.defects for each row execute function public.defect_logic();

create or replace function public.risk_logic() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_when = 'BEFORE' then
    if tg_op = 'UPDATE' then
      if old.status = 'schvaleno' and new.status = 'schvaleno' and (new.p_before,new.i_before,new.p_after,new.i_after,new.method_id) is distinct from (old.p_before,old.i_before,old.p_after,old.i_after,old.method_id) then
        raise exception 'Schválené hodnocení nelze měnit. Vraťte ho do stavu Návrh.' using errcode = '22023'; end if;
      if new.status = 'schvaleno' and old.status <> 'schvaleno' then
        if new.p_before is null or new.i_before is null then raise exception 'Hodnocení není úplné' using errcode = '22023'; end if;
        new.approved_by := auth.uid(); new.approved_at := now();
      elsif new.status in ('navrh','ke_schvaleni') then new.approved_by := null; new.approved_at := null; end if;
    end if; return new;
  end if;
  if new.p_before is not null and (tg_op = 'INSERT' or (new.p_before,new.i_before,new.p_after,new.i_after,new.method_id) is distinct from (old.p_before,old.i_before,old.p_after,old.i_after,old.method_id)) then
    insert into risk_assessments(organization_id, risk_id, method_id, method_version, p_before, i_before, p_after, i_after) values (new.organization_id, new.id, new.method_id, (select version from risk_methods where id = new.method_id), new.p_before, new.i_before, new.p_after, new.i_after); end if;
  return new;
end $$;
create trigger d_logic before update on public.risks for each row execute function public.risk_logic();
create trigger y_logic after insert or update on public.risks for each row execute function public.risk_logic();

create or replace function public.bump_version() returns trigger language plpgsql set search_path = public as $$
begin if (to_jsonb(new) - array['updated_at','version','active','checked_on','sort']) is distinct from (to_jsonb(old) - array['updated_at','version','active','checked_on','sort']) then new.version := old.version + 1; end if; return new; end $$;
create trigger b_version before update on public.inspection_templates for each row execute function public.bump_version();
create trigger b_version before update on public.risk_methods for each row execute function public.bump_version();
create trigger b_version before update on public.document_templates for each row execute function public.bump_version();
create trigger b_version before update on public.regulations for each row execute function public.bump_version();

create or replace function public.next_occurrence(d date, r text) returns date language sql immutable set search_path = public as $$
  select case r when 'denne' then d + 1 when 'tydne' then d + 7 when 'mesicne' then (d + interval '1 month')::date when 'ctvrtletne' then (d + interval '3 months')::date when 'rocne' then (d + interval '1 year')::date end $$;
create or replace function public.task_logic() returns trigger language plpgsql security definer set search_path = public as $$
declare nd date;
begin
  if tg_when = 'BEFORE' then
    if new.status = 'hotovo' and (tg_op = 'INSERT' or old.status <> 'hotovo') then new.completed_at := now(); elsif new.status <> 'hotovo' then new.completed_at := null; end if;
    return new;
  end if;
  if new.status = 'hotovo' and old.status <> 'hotovo' and new.recurrence <> 'zadne' and new.due_on is not null then
    nd := next_occurrence(new.due_on, new.recurrence);
    if new.recurrence_until is null or nd <= new.recurrence_until then
      insert into tasks(organization_id, client_id, building_id, job_id, title, description, category, priority, start_on, due_on, assignee_id, checklist, recurrence, recurrence_until, remind_days, custom, created_by)
      values (new.organization_id, new.client_id, new.building_id, new.job_id, new.title, new.description, new.category, new.priority, case when new.start_on is not null then new.start_on + (nd - new.due_on) end, nd, new.assignee_id,
        (select coalesce(jsonb_agg(x - 'done'), '[]') from jsonb_array_elements(new.checklist) x), new.recurrence, new.recurrence_until, new.remind_days, new.custom, new.created_by); end if;
  end if; return new;
end $$;
create trigger d_logic before insert or update on public.tasks for each row execute function public.task_logic();
create trigger y_logic after update on public.tasks for each row execute function public.task_logic();

-- Ověření odborných údajů jen s oprávněním .approve
create or replace function public.guard_verified() returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; f text := tg_argv[1]; is_v boolean;
begin
  is_v := n->>f in ('overeno','true');
  if is_v and (n->>f) is distinct from (o->>f) then
    if auth.uid() is not null and not has_perm(new.organization_id, tg_argv[0]) then raise exception 'Odborné ověření vyžaduje oprávnění %', tg_argv[0] using errcode = '42501'; end if;
    if tg_table_name = 'simulation_scenarios' then new.validated_by := auth.uid(); new.validated_at := now(); else new.verified_by := auth.uid(); new.verified_at := now(); end if;
  elsif not is_v then if tg_table_name = 'simulation_scenarios' then new.validated_by := null; new.validated_at := null; else new.verified_by := null; new.verified_at := null; end if;
  end if;
  return new;
end $$;
create trigger c_verified before insert or update on public.materials for each row execute function public.guard_verified('materials.approve','verified');
create trigger c_verified before insert or update on public.calculation_results for each row execute function public.guard_verified('pbr.approve','verified');
create trigger c_verified before insert or update on public.simulation_scenarios for each row execute function public.guard_verified('simulations.approve','validation');
-- Změna odborných údajů ověření ruší
create or replace function public.unverify_on_change() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'materials' and old.verified = 'overeno' and new.verified = 'overeno' and (to_jsonb(new) - array['updated_at','note','custom','library','verified_by','verified_at']) is distinct from (to_jsonb(old) - array['updated_at','note','custom','library','verified_by','verified_at']) then new.verified := 'neovereno'; end if;
  return new; end $$;
create trigger b_unverify before update on public.materials for each row execute function public.unverify_on_change();
create or replace function public.scenario_unvalidate() returns trigger language plpgsql set search_path = public as $$
begin if old.validation = 'overeno' and new.validation = 'overeno' and (new.params, new.plan) is distinct from (old.params, old.plan) then new.validation := 'neovereno'; end if; return new; end $$;
create trigger b_unvalidate before update on public.simulation_scenarios for each row execute function public.scenario_unvalidate();
create or replace function public.pbr_approved() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status = 'schvaleny' and old.status <> 'schvaleny' then new.approved_by := auth.uid(); new.approved_at := now(); elsif new.status <> 'schvaleny' then new.approved_by := null; new.approved_at := null; end if;
  if old.status = 'schvaleny' and new.status = 'schvaleny' and new.inputs is distinct from old.inputs then raise exception 'Schválené PBŘ nelze měnit' using errcode = '22023'; end if; return new; end $$;
create trigger d_logic before update on public.pbr_projects for each row execute function public.pbr_approved();

-- ============ Půdorysy: automatické verze ============
create or replace function public.plan_version() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_when = 'BEFORE' then if new.data is distinct from old.data then new.revision := old.revision + 1; new.updated_by := auth.uid(); end if; return new; end if;
  if tg_op = 'INSERT' or new.revision <> old.revision then
    insert into plan_versions(organization_id, plan_id, revision, data, note) values (new.organization_id, new.id, new.revision, new.data, nullif(current_setting('pyron.change_reason', true), ''));
    delete from plan_versions where plan_id = new.id and note is null and revision < new.revision - 50; end if;
  return new;
end $$;
create trigger d_rev before update on public.floor_plans for each row execute function public.plan_version();
create trigger y_ver after insert or update on public.floor_plans for each row execute function public.plan_version();

-- ============ Nabídky a faktury ============
create or replace function public.money_totals() returns trigger language plpgsql security definer set search_path = public as $$
declare n numeric := 0; v numeric := 0; it jsonb; l numeric;
begin
  if tg_op = 'UPDATE' and old.status <> 'koncept' and (new.items, new.client_id, new.code, new.issued_on) is distinct from (old.items, old.client_id, old.code, old.issued_on) then
    raise exception 'Vystavený doklad nelze měnit' using errcode = '22023'; end if;
  if jsonb_typeof(new.items) <> 'array' then raise exception 'Neplatné položky' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(new.items) loop
    l := round(coalesce((it->>'qty')::numeric, 0) * coalesce((it->>'price')::numeric, 0), 2); n := n + l; v := v + round(l * coalesce((it->>'vat')::numeric, 0) / 100, 2); end loop;
  new.total_net := n; new.total_vat := v; new.total := n + v;
  return new;
end $$;
create trigger d_totals before insert or update on public.quotes for each row execute function public.money_totals();
create trigger d_totals before insert or update on public.invoices for each row execute function public.money_totals();
create or replace function public.quote_status() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status is distinct from old.status then
  if not coalesce(('{"koncept":["odeslana","zrusena"],"odeslana":["prijata","odmitnuta","zrusena"],"odmitnuta":["zrusena"]}'::jsonb -> old.status) ? new.status, false) then raise exception 'Přechod ze stavu % do stavu % není povolen', old.status, new.status using errcode = '22023'; end if;
  if new.status = 'odeslana' and new.items = '[]' then raise exception 'Nabídka nemá žádné položky' using errcode = '22023'; end if;
  if new.status in ('prijata','odmitnuta') then new.decided_by := auth.uid(); new.decided_at := now(); end if; end if; return new; end $$;
create trigger c_status before update on public.quotes for each row execute function public.quote_status();
create or replace function public.invoice_status() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status is distinct from old.status then
  if old.status = 'stornovana' or (new.status = 'koncept') then raise exception 'Tento přechod není povolen' using errcode = '22023'; end if;
  if old.status = 'koncept' and new.status not in ('vystavena','stornovana') then raise exception 'Fakturu nejdřív vystavte' using errcode = '22023'; end if;
  if new.status = 'vystavena' and new.items = '[]' then raise exception 'Faktura nemá žádné položky' using errcode = '22023'; end if; end if; return new; end $$;
create trigger c_status before update on public.invoices for each row execute function public.invoice_status();
create or replace function public.invoice_paid() returns trigger language plpgsql security definer set search_path = public as $$
declare iid uuid := coalesce(new.invoice_id, old.invoice_id); s numeric; st text;
begin
  select status into st from invoices where id = iid;
  if tg_op = 'INSERT' and st in ('koncept','stornovana') then raise exception 'Platbu lze přidat jen k vystavené faktuře' using errcode = '22023'; end if;
  select coalesce(sum(amount),0) into s from payments where invoice_id = iid;
  update invoices set paid = s, status = case when status in ('koncept','stornovana') then status when s >= total and total > 0 then 'uhrazena' when s > 0 then 'castecne' else 'vystavena' end where id = iid;
  return null;
end $$;
create trigger y_paid after insert or delete or update on public.payments for each row execute function public.invoice_paid();
create or replace function public.quote_decide(p_quote uuid, p_accept boolean, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare q quotes; begin
  select * into q from quotes where id = p_quote;
  if q.id is null or not has_perm(q.organization_id, 'quotes.read') or not exists (select 1 from organization_members where organization_id = q.organization_id and user_id = auth.uid() and client_id = q.client_id) then raise exception 'Nabídka nebyla nalezena' using errcode = 'P0002'; end if;
  if q.status <> 'odeslana' then raise exception 'O nabídce už bylo rozhodnuto' using errcode = '22023'; end if;
  if q.valid_until is not null and q.valid_until < current_date then raise exception 'Platnost nabídky vypršela' using errcode = '22023'; end if;
  update quotes set status = case when p_accept then 'prijata' else 'odmitnuta' end, decision_note = left(p_note, 2000) where id = p_quote;
end $$;
create or replace function public.portal_jobs() returns table(id uuid, organization_id uuid, code text, title text, service_type text, status text, building text, start_on date, due_on date, outputs text, technician text)
language sql stable security definer set search_path = public as $$
  select j.id, j.organization_id, j.code, j.title, j.service_type, j.status, b.name, j.start_on, j.due_on, j.outputs, p.full_name from jobs j left join buildings b on b.id = j.building_id left join profiles p on p.id = j.technician_id
  where j.client_id = any(scoped_clients()) and j.organization_id = any(my_orgs()) and j.status in ('realizace','predano','fakturovano','uzavreno') order by j.created_at desc $$;

-- ============ Academy ============
create or replace function public.employee_link_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and not exists (select 1 from organization_members where organization_id = new.organization_id and user_id = new.user_id) then raise exception 'Účet nepatří členovi organizace' using errcode = '22023'; end if;
  if new.user_id is null and new.email is not null then select m.user_id into new.user_id from organization_members m join auth.users u on u.id = m.user_id where m.organization_id = new.organization_id and lower(u.email) = lower(new.email); end if;
  return new; end $$;
create trigger d_link before insert or update of email, user_id on public.employees for each row execute function public.employee_link_user();
create or replace function public.member_link_employee() returns trigger language plpgsql security definer set search_path = public as $$
begin update employees e set user_id = new.user_id from auth.users u where u.id = new.user_id and e.organization_id = new.organization_id and e.user_id is null and lower(e.email) = lower(u.email); return new; end $$;
create trigger y_link after insert on public.organization_members for each row execute function public.member_link_employee();

create or replace function public.is_my_assignment(a uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from training_assignments t join employees e on e.id = t.employee_id where t.id = a and e.user_id = auth.uid()) $$;
create or replace function public.my_courses() returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct t.course_id), '{}') from training_assignments t join employees e on e.id = t.employee_id where e.user_id = auth.uid() $$;
create or replace function public.my_employees() returns uuid[] language sql stable security definer set search_path = public as $$ select coalesce(array_agg(id), '{}') from employees where user_id = auth.uid() $$;

create or replace function public.training_logic() returns trigger language plpgsql security definer set search_path = public as $$
declare c courses;
begin
  if new.status = 'absolvovano' and (tg_op = 'INSERT' or old.status <> 'absolvovano') then
    select * into c from courses where id = new.course_id;
    new.completed_on := coalesce(new.completed_on, current_date);
    if new.valid_until is null and c.validity_months is not null then new.valid_until := (new.completed_on + make_interval(months => c.validity_months))::date; end if;
  end if; return new; end $$;
create trigger d_logic before insert or update on public.training_assignments for each row execute function public.training_logic();
create or replace function public.training_cert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'absolvovano' and (tg_op = 'INSERT' or old.status <> 'absolvovano') then
    insert into certificates(organization_id, assignment_id, code, employee_name, course_title, organization_name, issued_on, valid_until)
    select new.organization_id, new.id, 'PYR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), e.full_name, c.title, o.name, new.completed_on, new.valid_until from employees e, courses c, organizations o where e.id = new.employee_id and c.id = new.course_id and o.id = new.organization_id
    on conflict (assignment_id) do nothing; end if; return new; end $$;
create trigger y_cert after insert or update on public.training_assignments for each row execute function public.training_cert();

create or replace function public.test_questions(p_assignment uuid) returns table(id uuid, question text, options text[], multiple boolean) language plpgsql stable security definer set search_path = public as $$
begin
  if not is_my_assignment(p_assignment) then raise exception 'Školení nebylo nalezeno' using errcode = 'P0002'; end if;
  return query select q.id, q.question, q.options, array_length(q.correct,1) > 1 from course_questions q join training_assignments t on t.course_id = q.course_id where t.id = p_assignment order by q.sort, q.created_at;
end $$;
create or replace function public.mark_lesson(p_assignment uuid, p_lesson uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_my_assignment(p_assignment) then raise exception 'Školení nebylo nalezeno' using errcode = 'P0002'; end if;
  update training_assignments t set lessons_done = array(select distinct unnest(t.lessons_done || p_lesson)), status = case when status = 'prideleno' then 'probiha' else status end
    where t.id = p_assignment and t.status <> 'absolvovano' and exists (select 1 from course_lessons l where l.id = p_lesson and l.course_id = t.course_id);
  -- Kurz bez testu se dokončí přečtením všech lekcí
  update training_assignments t set status = 'absolvovano', score = null where t.id = p_assignment and t.status <> 'absolvovano'
    and not exists (select 1 from course_questions q where q.course_id = t.course_id) and not exists (select 1 from course_lessons l where l.course_id = t.course_id and not l.id = any(t.lessons_done));
end $$;
create or replace function public.submit_test(p_assignment uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare t training_assignments; c courses; q record; total int := 0; good int := 0; s int; ok boolean; used int; given int[];
begin
  if not is_my_assignment(p_assignment) then raise exception 'Školení nebylo nalezeno' using errcode = 'P0002'; end if;
  select * into t from training_assignments where id = p_assignment for update; select * into c from courses where id = t.course_id;
  if t.status = 'absolvovano' then raise exception 'Školení je už dokončené' using errcode = '22023'; end if;
  if exists (select 1 from course_lessons l where l.course_id = t.course_id and not l.id = any(t.lessons_done)) then raise exception 'Nejdřív projděte všechny lekce' using errcode = '22023'; end if;
  select count(*) into used from training_attempts where assignment_id = p_assignment;
  if c.max_attempts is not null and used >= c.max_attempts then raise exception 'Vyčerpali jste povolený počet pokusů' using errcode = '22023'; end if;
  for q in select * from course_questions where course_id = t.course_id loop
    total := total + 1; select coalesce(array_agg(x::int order by x::int), '{}') into given from jsonb_array_elements_text(coalesce(p_answers -> q.id::text, '[]')) x;
    if given = (select array_agg(y order by y) from unnest(q.correct) y) then good := good + 1; end if; end loop;
  if total = 0 then raise exception 'Kurz nemá test' using errcode = '22023'; end if;
  s := round(good * 100.0 / total); ok := s >= c.pass_percent;
  insert into training_attempts(organization_id, assignment_id, answers, score, passed) values (t.organization_id, t.id, p_answers, s, ok);
  update training_assignments set score = s, status = case when ok then 'absolvovano' when c.max_attempts is not null and used + 1 >= c.max_attempts then 'neuspech' else 'probiha' end where id = t.id;
  return jsonb_build_object('score', s, 'passed', ok, 'good', good, 'total', total, 'attempt', used + 1);
end $$;
create or replace function public.certificate_public(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', code, 'employee', employee_name, 'course', course_title, 'organization', organization_name, 'issued', issued_on, 'valid_until', valid_until, 'revoked', revoked_at is not null) from certificates where code = upper(trim(p_code)) $$;

-- ============ Limity tarifu ============
create or replace function public.plan_limit(org uuid, k text) returns numeric language sql stable security definer set search_path = public as $$
  select nullif(p.limits ->> k, '')::numeric from subscriptions s join subscription_plans p on p.key = s.plan_key where s.organization_id = org $$;
create or replace function public.enforce_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim numeric := plan_limit(new.organization_id, tg_argv[0]); n numeric; lbl text;
begin
  if exists (select 1 from subscriptions where organization_id = new.organization_id and status in ('pozastaveno','ukonceno')) then raise exception 'Předplatné organizace je pozastavené' using errcode = '22023'; end if;
  if lim is null then return new; end if;
  if tg_argv[0] = 'users' then select count(*) into n from organization_members where organization_id = new.organization_id and user_id <> new.user_id; lbl := 'počtu uživatelů';
  elsif tg_argv[0] = 'buildings' then select count(*) into n from buildings where organization_id = new.organization_id and archived_at is null; lbl := 'počtu objektů';
  elsif tg_argv[0] = 'assets' then select count(*) into n from assets where organization_id = new.organization_id; lbl := 'počtu zařízení';
  elsif tg_argv[0] = 'projects' then select (select count(*) from simulation_projects where organization_id = new.organization_id and status = 'aktivni') + (select count(*) from pbr_projects where organization_id = new.organization_id) into n; lbl := 'počtu aktivních projektů';
  elsif tg_argv[0] = 'storage_mb' then select (coalesce((select sum(size_bytes) from document_versions where organization_id = new.organization_id),0) + coalesce((select sum(size_bytes) from attachments where organization_id = new.organization_id),0) + new.size_bytes) / 1048576 - 1 into n; lbl := 'úložného prostoru';
  elsif tg_argv[0] = 'compute_credits' then select -coalesce(sum(delta),0) into n from compute_credits where organization_id = new.organization_id and created_at >= date_trunc('month', now()); lbl := 'výpočetních kreditů'; end if;
  if n >= lim then raise exception 'Tarif organizace dosáhl limitu %', lbl using errcode = '22023'; end if;
  return new;
end $$;
create trigger a_limit before insert on public.organization_members for each row execute function public.enforce_limit('users');
create trigger a_limit before insert on public.buildings for each row execute function public.enforce_limit('buildings');
create trigger a_limit before insert on public.assets for each row execute function public.enforce_limit('assets');
create trigger a_limit before insert on public.simulation_projects for each row execute function public.enforce_limit('projects');
create trigger a_limit before insert on public.pbr_projects for each row execute function public.enforce_limit('projects');
create trigger a_limit before insert on public.document_versions for each row execute function public.enforce_limit('storage_mb');
create trigger a_limit before insert on public.attachments for each row execute function public.enforce_limit('storage_mb');
create trigger a_limit before insert on public.simulation_jobs for each row execute function public.enforce_limit('compute_credits');

create or replace function public.org_usage(p_org uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_member(p_org) or is_platform_admin() then jsonb_build_object(
    'users', (select count(*) from organization_members where organization_id = p_org), 'buildings', (select count(*) from buildings where organization_id = p_org and archived_at is null),
    'assets', (select count(*) from assets where organization_id = p_org), 'projects', (select count(*) from simulation_projects where organization_id = p_org and status='aktivni') + (select count(*) from pbr_projects where organization_id = p_org),
    'storage_mb', round((coalesce((select sum(size_bytes) from document_versions where organization_id = p_org),0) + coalesce((select sum(size_bytes) from attachments where organization_id = p_org),0)) / 1048576.0, 1),
    'compute_credits', (select -coalesce(sum(delta),0) from compute_credits where organization_id = p_org and created_at >= date_trunc('month', now()))) end $$;
create or replace function public.request_plan(p_org uuid, p_plan text) returns void language plpgsql security definer set search_path = public as $$
begin if not has_perm(p_org, 'billing.manage') then raise exception 'Chybí oprávnění billing.manage' using errcode = '42501'; end if;
  if not exists (select 1 from subscription_plans where key = p_plan and active) then raise exception 'Neplatný tarif' using errcode = '22023'; end if;
  update subscriptions set requested_plan = p_plan, requested_at = now(), requested_by = auth.uid() where organization_id = p_org; end $$;
create or replace function public.update_billing(p_org uuid, p_billing jsonb) returns void language plpgsql security definer set search_path = public as $$
begin if not has_perm(p_org, 'billing.manage') then raise exception 'Chybí oprávnění billing.manage' using errcode = '42501'; end if;
  update subscriptions set billing = p_billing where organization_id = p_org; end $$;
create or replace function public.platform_orgs() returns table(id uuid, name text, created_at timestamptz, plan_key text, status text, trial_until date, current_until date, requested_plan text, requested_at timestamptz, usage jsonb) language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.created_at, s.plan_key, s.status, s.trial_until, s.current_until, s.requested_plan, s.requested_at, org_usage(o.id) from organizations o left join subscriptions s on s.organization_id = o.id where is_platform_admin() order by o.created_at $$;

-- ============ Založení organizace: předplatné a obecná matice rizik ============
create or replace function public.org_defaults() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into subscriptions(organization_id, plan_key, status, trial_until) select new.id, p.key, 'zkusebni', case when p.trial_days is not null then current_date + p.trial_days end from subscription_plans p where p.key = 'enterprise' on conflict do nothing;
  insert into risk_methods(organization_id, name, description, source, p_scale, i_scale, levels, created_by) values (new.id, 'Obecná matice 5 × 5', 'Skóre = pravděpodobnost × následek. Obecná metoda řízení rizik; stupnice a hranice upravte podle vlastní schválené metodiky.', 'Obecná metoda, není převzatá z normy',
    '["Velmi nízká","Nízká","Střední","Vysoká","Velmi vysoká"]', '["Zanedbatelný","Malý","Střední","Závažný","Kritický"]', '[{"max":4,"label":"Nízké","tone":"ok"},{"max":9,"label":"Střední","tone":"warn"},{"max":15,"label":"Vysoké","tone":"bad"},{"max":25,"label":"Kritické","tone":"bad"}]', new.created_by);
  return new;
end $$;
insert into public.subscription_plans(key, name, description, sort, modules) values
 ('starter','Starter','Evidence objektů, dokumentů, zařízení, kontrol a závad',1, array['zarizeni','kontroly','zavady','ukoly','legislativa']),
 ('professional','Professional','Starter + rizika, incidenty, půdorysy, reporty, šablony a školení',2, array['zarizeni','kontroly','zavady','ukoly','legislativa','rizika','incidenty','pudorysy','materialy','reporty','sablony','zamestnanci','academy']),
 ('simulation_pro','Simulation Pro','Professional + simulace a PBŘ Studio',3, array['zarizeni','kontroly','zavady','ukoly','legislativa','rizika','incidenty','pudorysy','materialy','reporty','sablony','zamestnanci','academy','simulace','pbr','integrace']),
 ('business','Business','Professional + obchod, nabídky, fakturace a integrace',4, array['zarizeni','kontroly','zavady','ukoly','legislativa','rizika','incidenty','pudorysy','materialy','reporty','sablony','zamestnanci','academy','obchod','nabidky','finance','integrace']),
 ('enterprise','Enterprise','Všechny moduly',5, null);
insert into public.subscriptions(organization_id, plan_key, status) select id, 'enterprise', 'zkusebni' from public.organizations on conflict do nothing;
insert into public.risk_methods(organization_id, name, description, source, p_scale, i_scale, levels) select id, 'Obecná matice 5 × 5', 'Skóre = pravděpodobnost × následek. Obecná metoda řízení rizik; stupnice a hranice upravte podle vlastní schválené metodiky.', 'Obecná metoda, není převzatá z normy',
  '["Velmi nízká","Nízká","Střední","Vysoká","Velmi vysoká"]', '["Zanedbatelný","Malý","Střední","Závažný","Kritický"]', '[{"max":4,"label":"Nízké","tone":"ok"},{"max":9,"label":"Střední","tone":"warn"},{"max":15,"label":"Vysoké","tone":"bad"},{"max":25,"label":"Kritické","tone":"bad"}]' from public.organizations;
create trigger y_defaults after insert on public.organizations for each row execute function public.org_defaults();

insert into public.asset_categories(organization_id, key, name, plan_type, sort) values
 (null,'hasici_pristroj','Hasicí přístroj','hasicak',1),(null,'hydrant','Hydrant','hydrant',2),(null,'pozarni_dvere','Požární dveře','dvere',3),(null,'pozarni_uzaver','Požární uzávěr','dvere',4),(null,'eps','EPS – ústředna a prvky','eps',5),
 (null,'detektor_kour','Detektor kouře','detektor',6),(null,'detektor_teplo','Tepelný detektor','detektor',7),(null,'tlacitkovy_hlasic','Tlačítkový hlásič','eps',8),(null,'sprinkler','Sprinkler','sprinkler',9),(null,'shz','Stabilní hasicí zařízení','sprinkler',10),
 (null,'nouzove_osvetleni','Nouzové osvětlení','osvetleni',11),(null,'pozarni_klapka','Požární klapka','klapka',12),(null,'odvod_koure','Zařízení pro odvod kouře','otk',13),(null,'evakuacni_znaceni','Evakuační značení','znaceni',14),(null,'evakuacni_pomucka','Evakuační pomůcka','znaceni',15),
 (null,'vzt_rozvod','Vzduchotechnický rozvod','vzt',16),(null,'ventilator','Ventilátor','vzt',17),(null,'ventilacni_otvor','Ventilační otvor','vzt',18),(null,'jine','Jiné zařízení','jine',99);

-- ============ Termíny a připomínky ============
create or replace function public.refresh_due(p_org uuid) returns void language plpgsql security definer set search_path = public as $$
declare r record; wk text := to_char(now(),'IYYY-IW'); td date := (now() at time zone 'Europe/Prague')::date; c int;
begin
  for r in select id, title, assignee_id, planned_on from inspections where organization_id = p_org and status in ('naplanovano','probiha') and planned_on <= td + 14 loop
    if r.planned_on < td then
      if r.assignee_id is not null then perform notify_user(p_org, r.assignee_id, 'prosle', 'Kontrola po termínu: ' || r.title, 'Termín byl ' || to_char(r.planned_on,'FMDD. FMMM. YYYY'), '/kontroly/' || r.id, 'il-' || r.id || r.planned_on); else perform notify_perm(p_org, 'inspections.approve', 'prosle', 'Kontrola po termínu: ' || r.title, 'Není přidělen technik', '/kontroly/' || r.id, 'il-' || r.id || r.planned_on); end if;
    elsif r.assignee_id is not null then perform notify_user(p_org, r.assignee_id, 'kontrola', 'Blíží se kontrola: ' || r.title, 'Termín ' || to_char(r.planned_on,'FMDD. FMMM. YYYY'), '/kontroly/' || r.id, 'is-' || r.id || r.planned_on);
    else perform notify_perm(p_org, 'inspections.approve', 'kontrola', 'Kontrola bez technika: ' || r.title, 'Termín ' || to_char(r.planned_on,'FMDD. FMMM. YYYY'), '/kontroly/' || r.id, 'is-' || r.id || r.planned_on); end if;
  end loop;
  select count(*) into c from assets where organization_id = p_org and status <> 'vyrazeno' and next_inspection_on < td; if c > 0 then perform notify_perm(p_org, 'inspections.write', 'prosle', 'Zařízení s prošlou kontrolou: ' || c, null, '/zarizeni?lhuta=prosla', 'al-' || p_org || wk); end if;
  select count(*) into c from assets where organization_id = p_org and status <> 'vyrazeno' and next_inspection_on between td and td + 30; if c > 0 then perform notify_perm(p_org, 'inspections.write', 'kontrola', 'Zařízení s kontrolou do 30 dnů: ' || c, null, '/zarizeni?lhuta=30', 'as-' || p_org || wk); end if;
  for r in select id, title, assignee_id, due_on from tasks where organization_id = p_org and status <> 'hotovo' and assignee_id is not null and due_on <= td + remind_days loop
    perform notify_user(p_org, r.assignee_id, case when r.due_on < td then 'prosle' else 'ukol' end, case when r.due_on < td then 'Úkol po termínu: ' else 'Blíží se termín úkolu: ' end || r.title, 'Termín ' || to_char(r.due_on,'FMDD. FMMM. YYYY'), '/ukoly/' || r.id, 't' || case when r.due_on < td then 'l-' else 's-' end || r.id || r.due_on); end loop;
  for r in select id, title, assignee_id, due_on from defects where organization_id = p_org and status not in ('odstranena','uzavrena') and due_on < td loop
    if r.assignee_id is not null then perform notify_user(p_org, r.assignee_id, 'prosle', 'Závada po termínu: ' || r.title, 'Termín byl ' || to_char(r.due_on,'FMDD. FMMM. YYYY'), '/zavady/' || r.id, 'dl-' || r.id || r.due_on); end if;
    perform notify_perm(p_org, 'defects.approve', 'prosle', 'Závada po termínu: ' || r.title, 'Termín byl ' || to_char(r.due_on,'FMDD. FMMM. YYYY'), '/zavady/' || r.id, 'dl-' || r.id || r.due_on); end loop;
  select count(*) into c from documents where organization_id = p_org and deleted_at is null and valid_until <= td + 30; if c > 0 then perform notify_perm(p_org, 'documents.approve', 'dokument', 'Dokumenty s končící nebo prošlou platností: ' || c, null, '/dokumenty?platnost=prosla', 'do-' || p_org || wk); end if;
  for r in select t.id, c2.title, e.user_id, t.due_on, t.valid_until, t.status from training_assignments t join courses c2 on c2.id = t.course_id join employees e on e.id = t.employee_id where t.organization_id = p_org and e.user_id is not null and e.status = 'aktivni' and ((t.status in ('prideleno','probiha') and t.due_on <= td + 14) or (t.status = 'absolvovano' and t.valid_until <= td + 30)) loop
    perform notify_user(p_org, r.user_id, 'skoleni', case when r.status = 'absolvovano' then 'Končí platnost školení: ' else 'Blíží se termín školení: ' end || r.title, null, '/moje-skoleni/' || r.id, 'tr-' || r.id || coalesce(r.valid_until, r.due_on)); end loop;
  select count(*) into c from training_assignments t join employees e on e.id = t.employee_id where t.organization_id = p_org and e.status = 'aktivni' and ((t.status in ('prideleno','probiha') and t.due_on < td) or (t.status = 'absolvovano' and t.valid_until < td)); if c > 0 then perform notify_perm(p_org, 'academy.write', 'prosle', 'Prošlá nebo neabsolvovaná školení: ' || c, null, '/academy', 'tp-' || p_org || wk); end if;
  select count(*) into c from invoices where organization_id = p_org and status in ('vystavena','castecne') and due_on < td; if c > 0 then perform notify_perm(p_org, 'finance.write', 'zakazka', 'Faktury po splatnosti: ' || c, null, '/faktury?po_splatnosti=1', 'fp-' || p_org || wk); end if;
  for r in select id, title, end_on from contracts where organization_id = p_org and status = 'platna' and end_on between td and td + 60 loop perform notify_perm(p_org, 'crm.write', 'zakazka', 'Končí smlouva: ' || r.title, to_char(r.end_on,'FMDD. FMMM. YYYY'), '/smlouvy/' || r.id, 'sm-' || r.id || r.end_on); end loop;
  update organizations set due_checked_at = now() where id = p_org;
end $$;
create or replace function public.refresh_my_due(p_org uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin if not is_member(p_org) or exists (select 1 from organizations where id = p_org and due_checked_at > now() - interval '1 hour') then return false; end if;
  perform refresh_due(p_org); return true; end $$;
create or replace function public.refresh_all_due() returns int language plpgsql security definer set search_path = public as $$
declare o uuid; n int := 0; begin for o in select id from organizations loop perform refresh_due(o); n := n + 1; end loop; delete from rate_limits where started_at < now() - interval '1 day'; delete from app_errors where created_at < now() - interval '90 days'; return n; end $$;

-- ============ Funkce pro stroje (volá jen aplikační server; přístup přes hash tokenu) ============
create or replace function public.secret_ok(k text, s text) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from platform_secrets where key = k and hash = encode(sha256(convert_to(s,'UTF8')),'hex')) $$;
create or replace function public.rate_hit(p_key text, p_max int, p_sec int) returns boolean language plpgsql security definer set search_path = public as $$
declare v int; begin
  insert into rate_limits(key, n) values (left(p_key,200), 1) on conflict (key) do update set n = case when rate_limits.started_at < now() - make_interval(secs => p_sec) then 1 else rate_limits.n + 1 end, started_at = case when rate_limits.started_at < now() - make_interval(secs => p_sec) then now() else rate_limits.started_at end returning n into v;
  return v <= p_max; end $$;
create or replace function public.cron_tick(p_secret text) returns int language plpgsql security definer set search_path = public as $$ begin if not secret_ok('cron', p_secret) then raise exception 'Neplatný klíč' using errcode = '42501'; end if; return refresh_all_due(); end $$;
create or replace function public.email_batch(p_secret text) returns table(id uuid, email text, title text, body text, href text, org text) language plpgsql security definer set search_path = public as $$
begin if not secret_ok('cron', p_secret) then raise exception 'Neplatný klíč' using errcode = '42501'; end if;
  return query with c as (select n.id from notifications n join notification_prefs p on p.user_id = n.user_id and p.kind = n.kind and p.email where n.emailed_at is null and n.created_at > now() - interval '3 days' order by n.created_at limit 100 for update of n skip locked),
    u as (update notifications n set emailed_at = now() from c where n.id = c.id returning n.*) select u.id, au.email::text, u.title, u.body, u.href, o.name from u join auth.users au on au.id = u.user_id join organizations o on o.id = u.organization_id; end $$;
create or replace function public.email_failed(p_secret text, p_id uuid) returns void language plpgsql security definer set search_path = public as $$ begin if secret_ok('cron', p_secret) then update notifications set emailed_at = null where id = p_id; end if; end $$;
create or replace function public.log_error(p_source text, p_message text, p_path text, p_user uuid, p_org uuid) returns void language sql security definer set search_path = public as $$ insert into app_errors(source, message, path, user_id, organization_id) values (left(p_source,40), left(p_message,1000), left(p_path,300), p_user, p_org) $$;

create or replace function public.worker_claim(p_hash text, p_engine text, p_cores int) returns jsonb language plpgsql security definer set search_path = public as $$
declare w compute_workers; j simulation_jobs;
begin
  update compute_workers set last_seen_at = now(), engine = left(p_engine,100), cores = p_cores where token_hash = p_hash and active returning * into w;
  if w.id is null then raise exception 'Neplatný token workeru' using errcode = '42501'; end if;
  update simulation_jobs set status = 'chyba', error = 'Výpočetní worker přestal odpovídat', finished_at = now() where organization_id = w.organization_id and status = 'bezi' and heartbeat_at < now() - interval '15 minutes';
  update simulation_jobs set status = 'bezi', worker_id = w.id, engine_version = left(p_engine,100), started_at = now(), heartbeat_at = now() where id = (select id from simulation_jobs where organization_id = w.organization_id and status = 'ceka' and not cancel_requested and threads <= p_cores order by created_at limit 1 for update skip locked) returning * into j;
  if j.id is null then return null; end if;
  return jsonb_build_object('id', j.id, 'engine', j.engine, 'fds_input', j.fds_input, 'max_minutes', j.max_minutes, 'threads', j.threads, 'params', j.params);
end $$;
create or replace function public.worker_job(p_hash text, p_job uuid) returns simulation_jobs language plpgsql security definer set search_path = public as $$
declare j simulation_jobs; begin select s.* into j from simulation_jobs s join compute_workers w on w.id = s.worker_id where s.id = p_job and w.token_hash = p_hash and w.active and s.status = 'bezi'; if j.id is null then raise exception 'Úloha neběží nebo nepatří tomuto workeru' using errcode = '42501'; end if; return j; end $$;
create or replace function public.worker_progress(p_hash text, p_job uuid, p_progress numeric, p_time numeric, p_log text) returns boolean language plpgsql security definer set search_path = public as $$
declare j simulation_jobs := worker_job(p_hash, p_job); begin update simulation_jobs set progress = least(greatest(p_progress,0),100), sim_time = p_time, log_tail = right(p_log, 20000), heartbeat_at = now() where id = j.id; update compute_workers set last_seen_at = now() where id = j.worker_id; return j.cancel_requested; end $$;
create or replace function public.worker_file(p_hash text, p_job uuid, p_name text, p_kind text, p_meta jsonb, p_data bytea) returns void language plpgsql security definer set search_path = public as $$
declare j simulation_jobs := worker_job(p_hash, p_job); begin
  if (select count(*) from simulation_files where job_id = j.id) >= 200 then raise exception 'Příliš mnoho souborů' using errcode = '22023'; end if;
  insert into simulation_files(organization_id, job_id, name, kind, meta, data) values (j.organization_id, j.id, p_name, p_kind, coalesce(p_meta,'{}'), p_data) on conflict (job_id, name) do update set data = excluded.data, meta = excluded.meta; end $$;
create or replace function public.worker_finish(p_hash text, p_job uuid, p_status text, p_error text, p_cpu numeric) returns void language plpgsql security definer set search_path = public as $$
declare j simulation_jobs := worker_job(p_hash, p_job); begin
  if p_status not in ('dokonceno','chyba','zruseno') then raise exception 'Neplatný stav' using errcode = '22023'; end if;
  update simulation_jobs set status = p_status, error = left(p_error, 4000), finished_at = now(), cpu_seconds = p_cpu, progress = case when p_status = 'dokonceno' then 100 else progress end where id = j.id;
  if p_cpu > 0 then insert into compute_credits(organization_id, delta, reason, job_id, created_by) values (j.organization_id, -round(p_cpu / 3600, 3), 'Výpočet FDS (1 kredit = 1 CPU hodina)', j.id, j.created_by); end if; end $$;
create or replace function public.job_cancel(p_job uuid) returns void language plpgsql security definer set search_path = public as $$
declare j simulation_jobs; begin select * into j from simulation_jobs where id = p_job; if j.id is null or not has_perm(j.organization_id, 'simulations.run') then raise exception 'K této akci nemáte oprávnění' using errcode = '42501'; end if;
  update simulation_jobs set cancel_requested = true, status = case when status = 'ceka' then 'zruseno' else status end, finished_at = case when status = 'ceka' then now() else finished_at end where id = p_job and status in ('ceka','bezi'); end $$;
create or replace function public.job_insert_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin new.status := 'ceka'; new.worker_id := null; new.progress := 0; new.started_at := null; new.finished_at := null; new.error := null; new.cancel_requested := false; new.cpu_seconds := null; new.engine_version := null; new.log_tail := null; return new; end $$;
create trigger b_guard before insert on public.simulation_jobs for each row execute function public.job_insert_guard();

create or replace function public.telemetry_push(p_hash text, p_events jsonb) returns int language plpgsql security definer set search_path = public as $$
declare s integration_sources; e jsonb; n int := 0; st text; aid uuid; ev telemetry_events;
begin
  select * into s from integration_sources where token_hash = p_hash and active; if s.id is null then raise exception 'Neplatný token zdroje' using errcode = '42501'; end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 500 then raise exception 'Očekává se pole nejvýše 500 událostí' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_events) loop
    st := e->>'state'; aid := null; if e ? 'asset_code' then select id into aid from assets where organization_id = s.organization_id and building_id = s.building_id and code = e->>'asset_code'; end if;
    insert into telemetry_events(organization_id, source_id, asset_code, asset_id, state, value, unit, message, occurred_at) values (s.organization_id, s.id, e->>'asset_code', aid, st, (e->>'value')::numeric, left(e->>'unit',20), left(e->>'message',500), coalesce((e->>'occurred_at')::timestamptz, now()));
    n := n + 1;
    if st in ('poplach','porucha') then perform notify_perm(s.organization_id, 'assets.write', 'system', case when st = 'poplach' then 'POPLACH: ' else 'Porucha: ' end || s.name, coalesce(e->>'message', e->>'asset_code'), '/integrace/zdroj/' || s.id, 'tm-' || s.id || st || coalesce(e->>'asset_code','') || to_char(now(),'YYYYMMDDHH24')); end if;
  end loop;
  if n > 0 then update integration_sources set last_event_at = now(), last_state = st where id = s.id; end if;
  return n; end $$;
create or replace function public.calendar_feed(p_hash text) returns jsonb language plpgsql security definer set search_path = public as $$
declare t calendar_tokens; begin
  update calendar_tokens set last_used_at = now() where token_hash = p_hash returning * into t; if t.user_id is null or not exists (select 1 from organization_members where organization_id = t.organization_id and user_id = t.user_id) then return null; end if;
  return coalesce((select jsonb_agg(x) from (
    select 'task-' || id uid, 'Úkol: ' || title title, due_on::text d, null::timestamptz s, null::timestamptz e, null loc, '/ukoly/' || id href, 'zadne' rec, null::date until, updated_at from tasks where organization_id = t.organization_id and assignee_id = t.user_id and due_on is not null and status <> 'hotovo'
    union all select 'insp-' || i.id, 'Kontrola: ' || i.title, i.planned_on::text, null, null, b.name || coalesce(', ' || b.address, ''), '/kontroly/' || i.id, 'zadne', null, i.updated_at from inspections i join buildings b on b.id = i.building_id where i.organization_id = t.organization_id and i.assignee_id = t.user_id and i.status in ('naplanovano','probiha')
    union all select 'ev-' || id, title, case when all_day then (starts_at at time zone 'Europe/Prague')::date::text end, case when not all_day then starts_at end, ends_at, location, '/kalendar', recurrence, recurrence_until, updated_at from calendar_events where organization_id = t.organization_id and (assignee_id is null or assignee_id = t.user_id) and starts_at > now() - interval '180 days'
    limit 2000) x), '[]'); end $$;

-- ============ RLS ============
create or replace function public.pyron_rls(t text, r text, w text, d text, mode text, extra text default null) returns void language plpgsql as $$
declare rd text; begin
  execute format('alter table public.%I enable row level security', t);
  rd := format('organization_id = any((select orgs_with_perm(%L))::uuid[])', r);
  if mode = 'scoped' then rd := rd || format(' and (organization_id = any((select unscoped_orgs())::uuid[]) or (client_id = any((select scoped_clients())::uuid[]) and (%s)))', coalesce(extra, 'true'));
  elsif mode = 'org' then rd := rd || ' and organization_id = any((select unscoped_orgs())::uuid[])'; end if;
  execute format('create policy %I on public.%I for select to authenticated using (%s)', t || '_select', t, rd);
  if w is not null then
    execute format('create policy %I on public.%I for insert to authenticated with check (organization_id = any((select orgs_with_perm(%L))::uuid[]) and organization_id = any((select unscoped_orgs())::uuid[]))', t || '_insert', t, w);
    execute format('create policy %I on public.%I for update to authenticated using (organization_id = any((select orgs_with_perm(%L))::uuid[]) and organization_id = any((select unscoped_orgs())::uuid[])) with check (organization_id = any((select orgs_with_perm(%L))::uuid[]))', t || '_update', t, w, w); end if;
  if d is not null then execute format('create policy %I on public.%I for delete to authenticated using (organization_id = any((select orgs_with_perm(%L))::uuid[]) and organization_id = any((select unscoped_orgs())::uuid[]))', t || '_delete', t, d); end if;
end $$;
select pyron_rls('assets','assets.read','assets.write','assets.delete','scoped');
select pyron_rls('asset_events','assets.read','assets.write','assets.delete','scoped');
select pyron_rls('inspection_templates','inspections.read','inspections.write','inspections.delete','org');
select pyron_rls('inspections','inspections.read','inspections.write','inspections.delete','scoped');
select pyron_rls('inspection_assets','inspections.read','inspections.write','inspections.write','scoped');
select pyron_rls('incidents','incidents.read','incidents.write','incidents.delete','scoped');
select pyron_rls('evacuation_drills','incidents.read','incidents.write','incidents.delete','scoped');
select pyron_rls('defects','defects.read','defects.write','defects.delete','scoped');
select pyron_rls('risk_methods','risks.read','risks.approve','risks.delete','all');
select pyron_rls('risk_library','risks.read','risks.write','risks.write','org');
select pyron_rls('risks','risks.read','risks.write','risks.delete','scoped','status in (''schvaleno'',''archivovano'')');
select pyron_rls('risk_measures','risks.read','risks.write','risks.write','scoped');
select pyron_rls('risk_assessments','risks.read',null,null,'org');
select pyron_rls('tasks','tasks.read','tasks.write','tasks.delete','org');
create policy tasks_own on public.tasks for select to authenticated using (assignee_id = (select auth.uid()) and organization_id = any((select my_orgs())::uuid[]));
create policy tasks_own_update on public.tasks for update to authenticated using (assignee_id = (select auth.uid()) and organization_id = any((select my_orgs())::uuid[])) with check (assignee_id = (select auth.uid()));
select pyron_rls('calendar_events','tasks.read','tasks.write','tasks.write','org');
select pyron_rls('fire_compartments','plans.read','plans.write','plans.delete','scoped');
select pyron_rls('floor_plans','plans.read','plans.write','plans.delete','scoped');
select pyron_rls('plan_versions','plans.read',null,null,'org');
create policy plan_versions_note on public.plan_versions for update to authenticated using (organization_id = any((select orgs_with_perm('plans.write'))::uuid[]));
select pyron_rls('models_3d','plans.read','plans.write','plans.delete','scoped');
select pyron_rls('bim_elements','plans.read','plans.write','plans.write','scoped');
select pyron_rls('materials','materials.read','materials.write','materials.delete','org');
select pyron_rls('simulation_projects','simulations.read','simulations.run','simulations.run','scoped');
select pyron_rls('simulation_scenarios','simulations.read','simulations.run','simulations.run','scoped');
select pyron_rls('simulation_jobs','simulations.read',null,'simulations.run','scoped','status = ''dokonceno''');
create policy simulation_jobs_insert on public.simulation_jobs for insert to authenticated with check (organization_id = any((select orgs_with_perm('simulations.run'))::uuid[]) and organization_id = any((select unscoped_orgs())::uuid[]));
select pyron_rls('simulation_files','simulations.read',null,null,'scoped');
select pyron_rls('compute_workers','integrations.manage','integrations.manage','integrations.manage','org');
select pyron_rls('pbr_projects','pbr.read','pbr.write','pbr.delete','scoped','status = ''schvaleny''');
select pyron_rls('calculation_results','pbr.read','pbr.write','pbr.write','org');
select pyron_rls('document_templates','templates.read','templates.write','templates.delete','org');
select pyron_rls('report_definitions','reports.read','reports.write','reports.delete','org');
select pyron_rls('employees','employees.read','employees.write','employees.delete','org');
create policy employees_self on public.employees for select to authenticated using (user_id = (select auth.uid()));
select pyron_rls('courses','academy.read','academy.write','academy.delete','org');
create policy courses_mine on public.courses for select to authenticated using (id = any((select my_courses())::uuid[]));
select pyron_rls('course_lessons','academy.read','academy.write','academy.write','org');
create policy course_lessons_mine on public.course_lessons for select to authenticated using (course_id = any((select my_courses())::uuid[]));
select pyron_rls('course_questions','academy.write','academy.write','academy.write','org');
select pyron_rls('training_assignments','academy.read','academy.write','academy.delete','org');
create policy training_mine on public.training_assignments for select to authenticated using (employee_id = any((select my_employees())::uuid[]));
select pyron_rls('training_attempts','academy.read',null,null,'org');
create policy attempts_mine on public.training_attempts for select to authenticated using (is_my_assignment(assignment_id));
select pyron_rls('certificates','academy.read',null,null,'org');
create policy certificates_mine on public.certificates for select to authenticated using (is_my_assignment(assignment_id));
create policy certificates_revoke on public.certificates for update to authenticated using (organization_id = any((select orgs_with_perm('academy.write'))::uuid[]));
select pyron_rls('jobs','crm.read','crm.write','crm.delete','org');
select pyron_rls('time_entries','crm.read',null,null,'org');
create policy time_insert on public.time_entries for insert to authenticated with check (organization_id = any((select orgs_with_perm('crm.read'))::uuid[]) and organization_id = any((select unscoped_orgs())::uuid[]) and (user_id = (select auth.uid()) or organization_id = any((select orgs_with_perm('crm.write'))::uuid[])));
create policy time_delete on public.time_entries for delete to authenticated using (user_id = (select auth.uid()) or organization_id = any((select orgs_with_perm('crm.write'))::uuid[]));
select pyron_rls('quotes','quotes.read','quotes.write','quotes.delete','scoped','status <> ''koncept''');
select pyron_rls('contracts','crm.read','crm.write','crm.delete','org');
select pyron_rls('invoices','finance.read','finance.write',null,'scoped','status <> ''koncept''');
create policy invoices_delete on public.invoices for delete to authenticated using (status = 'koncept' and organization_id = any((select orgs_with_perm('finance.delete'))::uuid[]));
select pyron_rls('payments','finance.read','finance.write','finance.write','scoped');
select pyron_rls('integration_sources','assets.read','integrations.manage','integrations.manage','scoped');
select pyron_rls('telemetry_events','assets.read',null,null,'scoped');
select pyron_rls('custom_fields','objects.read','org.manage','org.manage','all');
select pyron_rls('document_categories','documents.read','org.manage','org.manage','all');
select pyron_rls('acknowledgements','documents.read',null,null,'scoped');
create policy ack_insert on public.acknowledgements for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from documents d where d.id = document_id and d.organization_id = acknowledgements.organization_id and d.current_version = version));

alter table public.asset_categories enable row level security;
create policy asset_categories_select on public.asset_categories for select to authenticated using (organization_id is null or organization_id = any((select my_orgs())::uuid[]));
create policy asset_categories_write on public.asset_categories for insert to authenticated with check (organization_id = any((select orgs_with_perm('assets.write'))::uuid[]));
create policy asset_categories_update on public.asset_categories for update to authenticated using (organization_id = any((select orgs_with_perm('assets.write'))::uuid[]));
create policy asset_categories_delete on public.asset_categories for delete to authenticated using (organization_id = any((select orgs_with_perm('assets.delete'))::uuid[]));
alter table public.regulations enable row level security;
create policy regulations_select on public.regulations for select to authenticated using (organization_id is null or organization_id = any((select orgs_with_perm('regulations.read'))::uuid[]));
create policy regulations_insert on public.regulations for insert to authenticated with check (organization_id = any((select orgs_with_perm('regulations.write'))::uuid[]));
create policy regulations_update on public.regulations for update to authenticated using (organization_id = any((select orgs_with_perm('regulations.write'))::uuid[])) with check (organization_id is not null);
create policy regulations_delete on public.regulations for delete to authenticated using (organization_id = any((select orgs_with_perm('regulations.delete'))::uuid[]));
alter table public.regulation_favorites enable row level security;
create policy fav_own on public.regulation_favorites for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.notifications enable row level security;
create policy notif_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notif_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notif_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
alter table public.notification_prefs enable row level security;
create policy prefs_own on public.notification_prefs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.calendar_tokens enable row level security;
create policy caltok_own on public.calendar_tokens for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and is_member(organization_id));

-- Komentáře a přílohy: právo podle typu záznamu; klient jen svoje a neinterní
alter table public.comments enable row level security;
create policy comments_select on public.comments for select to authenticated using (has_perm(organization_id, entity_perm(entity,'read')) and (organization_id = any((select unscoped_orgs())::uuid[]) or (not internal and client_id = any((select scoped_clients())::uuid[]))));
create policy comments_insert on public.comments for insert to authenticated with check (created_by = (select auth.uid()) and has_perm(organization_id, entity_perm(entity,'read')) and (organization_id = any((select unscoped_orgs())::uuid[]) or (not internal and client_id = any((select scoped_clients())::uuid[]))));
create policy comments_delete on public.comments for delete to authenticated using (created_by = (select auth.uid()));
alter table public.attachments enable row level security;
create policy attachments_select on public.attachments for select to authenticated using ((entity = 'organizations' and is_member(organization_id)) or (has_perm(organization_id, entity_perm(entity,'read')) and (organization_id = any((select unscoped_orgs())::uuid[]) or (not internal and client_id = any((select scoped_clients())::uuid[])))) or (entity = 'courses' and record_id = any((select my_courses())::uuid[])));
create policy attachments_insert on public.attachments for insert to authenticated with check (created_by = (select auth.uid()) and ((organization_id = any((select unscoped_orgs())::uuid[]) and has_perm(organization_id, entity_perm(entity,'write')))
  or (not internal and entity in ('clients','defects') and client_id = any((select scoped_clients())::uuid[]) and has_perm(organization_id, entity_perm(entity,'read')))));
create policy attachments_update on public.attachments for update to authenticated using (organization_id = any((select unscoped_orgs())::uuid[]) and has_perm(organization_id, entity_perm(entity,'write')));
create policy attachments_delete on public.attachments for delete to authenticated using (organization_id = any((select unscoped_orgs())::uuid[]) and has_perm(organization_id, entity_perm(entity,'write')));
-- Klient záznamu u komentářů a příloh nelze podvrhnout: odvodí se z cílového záznamu a musí patřit stejné organizaci
create or replace function public.polymorphic_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; c uuid; hc boolean; ho boolean;
begin
  if entity_perm(new.entity,'read') like 'neznamy%' then raise exception 'Neznámý typ záznamu' using errcode = '22023'; end if;
  if new.entity = 'organizations' then o := new.record_id; c := null;
  else
    select bool_or(column_name = 'client_id'), bool_or(column_name = 'organization_id') into hc, ho from information_schema.columns where table_schema = 'public' and table_name = new.entity;
    if new.entity = 'clients' then select organization_id, id into o, c from clients where id = new.record_id;
    else execute format('select organization_id, %s from public.%I where id = $1', case when hc then 'client_id' else 'null::uuid' end, new.entity) into o, c using new.record_id; end if;
  end if;
  if o is null or o <> new.organization_id then raise exception 'Záznam nebyl nalezen' using errcode = 'P0002'; end if;
  new.client_id := c; return new;
end $$;
create trigger a_guard before insert or update of entity, record_id, client_id, organization_id on public.comments for each row execute function public.polymorphic_guard();
create trigger a_guard before insert or update of entity, record_id, client_id, organization_id on public.attachments for each row execute function public.polymorphic_guard();

-- Předplatné a platforma
alter table public.platform_admins enable row level security;
create policy pa_self on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));
alter table public.subscription_plans enable row level security;
create policy plans_select_all on public.subscription_plans for select to authenticated using (true);
create policy plans_admin on public.subscription_plans for update to authenticated using ((select is_platform_admin())) with check ((select is_platform_admin()));
create policy plans_admin_ins on public.subscription_plans for insert to authenticated with check ((select is_platform_admin()));
alter table public.subscriptions enable row level security;
create policy subs_select on public.subscriptions for select to authenticated using (organization_id = any((select unscoped_orgs())::uuid[]) or (select is_platform_admin()));
create policy subs_admin on public.subscriptions for update to authenticated using ((select is_platform_admin())) with check ((select is_platform_admin()));
alter table public.compute_credits enable row level security;
create policy credits_select on public.compute_credits for select to authenticated using (organization_id = any((select unscoped_orgs())::uuid[]) or (select is_platform_admin()));
create policy credits_admin on public.compute_credits for insert to authenticated with check ((select is_platform_admin()));
alter table public.counters enable row level security; alter table public.rate_limits enable row level security; alter table public.platform_secrets enable row level security;
alter table public.app_errors enable row level security;
create policy errors_admin on public.app_errors for select to authenticated using ((select is_platform_admin()));

-- Klientský uživatel nevidí ostatní klienty organizace (jen pracovníky)
create or replace function public.org_members(p_org uuid) returns table(user_id uuid, email text, full_name text, role_id uuid, role_name text, client_id uuid, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, p.full_name, m.role_id, r.name, m.client_id, m.created_at from organization_members m join auth.users u on u.id = m.user_id left join profiles p on p.id = m.user_id join roles r on r.id = m.role_id
  where m.organization_id = p_org and is_member(p_org) and (client_scope_ok(p_org, null) or m.client_id is null or m.user_id = auth.uid()) order by u.email $$;
create or replace function public.client_scope_ok(org uuid, cli uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select m.client_id is null or coalesce(m.client_id = cli, false) from organization_members m where m.organization_id = org and m.user_id = auth.uid()), false) $$;
drop policy members_select on public.organization_members;
create policy members_select on public.organization_members for select to authenticated using (user_id = (select auth.uid()) or organization_id = any((select unscoped_orgs())::uuid[]) or (client_id is null and organization_id = any((select my_orgs())::uuid[])));

-- Úklid koše podle politiky uchovávání: vrátí klíče souborů, které lze odstranit z úložiště
create or replace function public.purge_trash(p_org uuid) returns text[] language plpgsql security definer set search_path = public as $$
declare d int; ks text[]; begin
  if not has_perm(p_org, 'org.manage') then raise exception 'Chybí oprávnění org.manage' using errcode = '42501'; end if;
  select retention_days into d from organizations where id = p_org; if d is null then raise exception 'Nejdřív nastavte dobu uchování' using errcode = '22023'; end if;
  select coalesce(array_agg(v.storage_key), '{}') into ks from document_versions v join documents x on x.id = v.document_id where x.organization_id = p_org and x.deleted_at < now() - make_interval(days => d);
  delete from documents where organization_id = p_org and deleted_at < now() - make_interval(days => d); return ks; end $$;
create or replace function public.can_upload(p_org uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m where m.organization_id = p_org and m.user_id = auth.uid() and (m.client_id is not null or exists (select 1 from role_permissions rp where rp.role_id = m.role_id and (rp.permission_key like '%.write' or rp.permission_key in ('org.manage','simulations.run'))))) $$;
create or replace function public.can_see_file(p_key text) returns boolean language sql stable security invoker set search_path = public as $$
  select exists (select 1 from document_versions where storage_key = p_key) or exists (select 1 from attachments where storage_key = p_key) $$;

drop function public.pyron_rls(text,text,text,text,text,text);
revoke all on all tables in schema public from anon;
revoke all on public.counters, public.rate_limits, public.platform_secrets from authenticated;
revoke insert, update, delete on public.app_errors, public.risk_assessments, public.simulation_files, public.telemetry_events, public.training_attempts, public.audit_logs, public.permissions, public.platform_admins from authenticated;
revoke update on public.simulation_jobs from authenticated;
grant select on public.app_errors to authenticated;
-- Interní a strojové funkce: nevolatelné přihlášenými uživateli
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not exists (select 1 from pg_depend dp where dp.objid = p.oid and dp.deptype = 'e') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.proname in ('notify_user','notify_client','notify_perm','refresh_due','refresh_all_due','next_code','secret_ok','rate_hit','cron_tick','email_batch','email_failed','log_error','worker_claim','worker_job','worker_progress','worker_file','worker_finish','telemetry_push','calendar_feed','certificate_public') then
      execute format('revoke execute on function %s from authenticated', f.sig);
      if f.proname in ('rate_hit','cron_tick','email_batch','email_failed','log_error','worker_claim','worker_progress','worker_file','worker_finish','telemetry_push','calendar_feed','certificate_public') then execute format('grant execute on function %s to pyron_app', f.sig); end if;
    else execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
grant usage on schema public to pyron_app;

-- ============ Základní předpisy (metadata ověřena 23. 12. 2026 na tzb-info.cz; znění se nepřebírá) ============
insert into public.regulations(organization_id, kind, number, title, area, issued_on, effective_on, version_note, url, modules, checked_on, created_by) values
 (null,'zakon','133/1985 Sb.','Zákon o požární ochraně','Požární ochrana','1985-12-17','1986-07-01','Mnohokrát novelizován (naposledy zjištěno 292/2025 Sb.). Aktuální znění vždy ověřte v e-Sbírce.','https://www.e-sbirka.cz/sb/1985/133', array['kontroly','academy','incidenty'],'2026-12-23',null),
 (null,'vyhlaska','246/2001 Sb.','Vyhláška o stanovení podmínek požární bezpečnosti a výkonu státního požárního dozoru (vyhláška o požární prevenci)','Požární prevence','2001-06-29','2001-07-23','Změny: 221/2014, 19/2021, 377/2021, 467/2025 Sb. Aktuální znění vždy ověřte v e-Sbírce.','https://www.e-sbirka.cz/sb/2001/246', array['kontroly','zarizeni','academy','pbr'],'2026-12-23',null),
 (null,'vyhlaska','23/2008 Sb.','Vyhláška o technických podmínkách požární ochrany staveb','Požární bezpečnost staveb','2008-01-29','2008-07-01','Změny: 268/2011, 232/2023 Sb. Aktuální znění vždy ověřte v e-Sbírce.','https://www.e-sbirka.cz/sb/2008/23', array['pbr'],'2026-12-23',null),
 (null,'vyhlaska','460/2021 Sb.','Vyhláška o kategorizaci staveb z hlediska požární bezpečnosti a ochrany obyvatelstva','Požární bezpečnost staveb','2021-12-06','2021-12-11','Aktuální znění vždy ověřte v e-Sbírce.','https://www.e-sbirka.cz/sb/2021/460', array['pbr'],'2026-12-23',null);
