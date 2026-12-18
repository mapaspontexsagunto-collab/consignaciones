-- =====================================================================
-- MIGRACION v7: borrar partes erroneos o de prueba (solo administradores)
-- Ejecutar UNA vez en Supabase > SQL Editor. Es seguro repetirla.
--  · Registro permanente de los partes borrados (quien, cuando, que parte)
--  · Funcion borrar_permit(id): solo admin; borra el parte, sus fotos y su historial
--    en una sola operacion y devuelve las rutas de fotos para limpiar el almacen.
--  · Nadie puede borrar partes directamente: solo esta funcion.
-- =====================================================================
create table if not exists public.permits_borrados(
  id uuid primary key default gen_random_uuid(),
  permit_id uuid, seq bigint, code text, machine_name text, status text, description text,
  requested_name text, requested_at timestamptz,
  deleted_by uuid, deleted_by_name text, deleted_at timestamptz not null default now()
);
alter table public.permits_borrados enable row level security;
drop policy if exists pborr_sel on public.permits_borrados;
create policy pborr_sel on public.permits_borrados for select to authenticated using (public.my_role() = 'admin');
grant select on public.permits_borrados to authenticated;

create or replace function public.borrar_permit(p_id uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  p permits%rowtype; j jsonb; paths text[] := '{}'; v text; el jsonb; who text;
begin
  if public.my_role() is distinct from 'admin' then
    raise exception 'Solo un administrador puede borrar partes';
  end if;
  select * into p from permits where id = p_id;
  if not found then raise exception 'El parte ya no existe'; end if;
  j := to_jsonb(p);
  select full_name into who from profiles where id = auth.uid();

  -- rutas de fotos y firmas guardadas en el almacen (las "data:" no son archivos)
  select coalesce(array_agg(path), '{}') into paths from permit_photos where permit_id = p_id;
  for v in select unnest(array[j->>'auth_sig', j->>'close_sig']) loop
    if v is not null and v <> '' and v not like 'data:%' then paths := paths || v; end if;
  end loop;
  for el in select * from jsonb_array_elements(coalesce(j->'points', '[]'::jsonb)) loop
    v := el->>'photo'; if v is not null and v <> '' and v not like 'data:%' then paths := paths || v; end if;
  end loop;
  for el in select * from jsonb_array_elements(coalesce(j->'shifts', '[]'::jsonb)) loop
    v := el->>'vb_sig'; if v is not null and v <> '' and v not like 'data:%' then paths := paths || v; end if;
  end loop;

  insert into permits_borrados(permit_id, seq, code, machine_name, status, description, requested_name, requested_at, deleted_by, deleted_by_name)
  values (p.id, p.seq, j->>'code', p.machine_name, p.status, p.description, p.requested_name, p.requested_at, auth.uid(), who);

  -- reglas de negocio e historico inalterable desactivados solo durante este borrado
  alter table permits        disable trigger user;
  alter table permit_photos  disable trigger user;
  alter table permit_events  disable trigger user;
  delete from permit_photos where permit_id = p_id;
  delete from permit_events where permit_id = p_id;
  delete from permits where id = p_id;
  alter table permits        enable trigger user;
  alter table permit_photos  enable trigger user;
  alter table permit_events  enable trigger user;
  return paths;
end $$;

revoke all on function public.borrar_permit(uuid) from public, anon;
grant execute on function public.borrar_permit(uuid) to authenticated;
