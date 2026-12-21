-- =====================================================================
-- LockLoto · migración v12 · Refuerzo de seguridad y estabilidad
-- EJECUTAR SOLO en el proyecto Supabase de LockLoto (oblslokypnbltqkftcra).
-- Requiere haber ejecutado antes schema.sql y v3…v11. Es idempotente.
-- No toca datos. Añade comprobaciones nuevas sin reescribir las existentes.
-- =====================================================================

-- 1) Nadie puede quitar a un participante de un parte ni "reabrir" su salida.
--    Evita que dos técnicos que editan a la vez se borren el candado el uno al otro.
create or replace function public.permits_people() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb;
begin
  if auth.uid() is null and current_user in ('postgres','supabase_admin') then return new; end if;
  if tg_op <> 'UPDATE' then return new; end if;
  for o in select * from jsonb_array_elements(coalesce(old.participants,'[]'::jsonb)) loop
    select e into n from jsonb_array_elements(coalesce(new.participants,'[]'::jsonb)) e where e->>'id' = o->>'id' limit 1;
    if n is null then
      raise exception 'No se puede quitar a % del parte (otra persona lo ha modificado: recarga)', o->>'name';
    end if;
    if o->>'left_at' is not null and n->>'left_at' is null then
      raise exception 'No se puede reabrir la salida de %', o->>'name';
    end if;
    if o->>'joined_at' is not null and n->>'joined_at' is null then
      raise exception 'No se puede anular la incorporación de %', o->>'name';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists zzz_permits_people on public.permits;
create trigger zzz_permits_people before update on public.permits
  for each row execute function public.permits_people();

-- 2) Fotos del parte: solo de un parte existente y vivo, y dentro de su carpeta.
drop policy if exists photos_ins on public.permit_photos;
create policy photos_ins on public.permit_photos for insert to authenticated
  with check (
    is_active() and taken_by = auth.uid()
    and exists (select 1 from public.permits p
                where p.id = permit_id and p.status in ('autorizada','consignada','por_validar'))
    and path like permit_id::text || '/%'
  );

-- 3) Almacén de fotos: tamaño máximo y solo imágenes.
update storage.buckets
   set file_size_limit = 10 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif']
 where id = 'fotos';

-- 4) Quitar permisos a usuarios anónimos / públicos.
do $$
declare f text;
begin
  foreach f in array array[
    'public.my_role()','public.is_active()','public.handle_new_user()','public.inv_aplica()',
    'public.permits_guard()','public.permits_log()','public.permits_code()','public.permits_sigs()',
    'public.permits_people()','public.borrar_permit(uuid)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke all on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;
end $$;
revoke all on public.responsables_pub from anon;
do $$ begin
  execute 'revoke all on all tables in schema public from anon';
  execute 'revoke all on all sequences in schema public from anon';
end $$;

-- Comprobación rápida (debe listar el trigger nuevo):
--   select tgname from pg_trigger where tgrelid = 'public.permits'::regclass and not tgisinternal;
