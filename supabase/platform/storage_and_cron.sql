-- Pouze Supabase (lokálně se nespouští): oprávnění k souborům v privátním úložišti „documents“ a plánovaná údržba.
drop policy if exists pyron_docs_insert on storage.objects;
drop policy if exists pyron_docs_select on storage.objects;
drop policy if exists pyron_docs_delete on storage.objects;
create policy pyron_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.can_upload(((storage.foldername(name))[1])::uuid));
create policy pyron_docs_select on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (owner_id = (select auth.uid())::text or public.can_see_file(name)));
create policy pyron_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.can_upload(((storage.foldername(name))[1])::uuid) and not public.can_see_file(name));
create extension if not exists pg_cron;
select cron.schedule('pyron-udrzba', '12 * * * *', 'select public.refresh_all_due()');
