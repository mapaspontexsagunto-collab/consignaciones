-- =====================================================================
-- LockLoto · migración v14 · Correcciones tras el test final
-- EJECUTAR SOLO en el proyecto Supabase de LockLoto (oblslokypnbltqkftcra).
-- Requiere schema.sql y v3…v13. Es idempotente.
--  1) El almacén 'fotos' vuelve a admitir Excel (la importación lo necesita).
--  2) Bloqueo del PIN fiable (serializado) y por usuario, con tope global.
--  3) verificar_pin solo para partes existentes y vivos.
--  4) Las firmas nuevas deben existir como archivo en el almacén.
--  5) Participantes: la comprobación de v12 tolera partes antiguos sin id.
-- =====================================================================

-- 1) Excel permitido en el almacén (conserva los tipos que ya hubiera)
update storage.buckets
   set allowed_mime_types = (select array(select distinct unnest(
         coalesce(allowed_mime_types, '{}'::text[]) ||
         array['image/jpeg','image/png','image/webp','image/gif',
               'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])))
 where id = 'fotos';
update storage.buckets
   set file_size_limit = greatest(coalesce(file_size_limit, 0), 20 * 1024 * 1024)
 where id = 'fotos';

-- 2) Bloqueo por (firmante, usuario): 5 fallos -> 15 min. Tope global por firmante:
--    25 fallos seguidos -> 60 min (frena a quien use muchas cuentas).
create table if not exists public.firmante_fallos (
  firmante_id uuid not null references public.firmantes(id) on delete cascade,
  user_id uuid not null,
  fallos int not null default 0,
  bloqueado_hasta timestamptz,
  primary key (firmante_id, user_id)
);
alter table public.firmante_fallos enable row level security;
revoke all on public.firmante_fallos from anon, authenticated;

create or replace function public.verificar_pin(p_firmante uuid, p_permit uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f public.firmantes%rowtype; u public.firmante_fallos%rowtype; h text; tk uuid; obl boolean; me uuid := auth.uid();
begin
  if not public.is_active() then return jsonb_build_object('ok', false, 'error', 'Usuario no activo'); end if;
  -- serializa los intentos de un mismo firmante (evita saltarse el bloqueo con peticiones paralelas)
  select * into f from public.firmantes where id = p_firmante and active for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Firmante no válido'); end if;
  if not exists (select 1 from public.permits where id = p_permit and status in ('solicitada','autorizada','consignada','por_validar')) then
    return jsonb_build_object('ok', false, 'error', 'El parte no existe o ya está cerrado');
  end if;
  select coalesce((valor->>'obligatorio')::boolean, false) into obl from public.ajustes where id = 'pin';
  select pin_hash into h from public.firmante_pins where firmante_id = p_firmante;
  if h is null then
    if coalesce(obl, false) then return jsonb_build_object('ok', false, 'error', f.full_name || ' aún no tiene PIN. Pide al administrador que se lo asigne.'); end if;
    return jsonb_build_object('ok', true, 'token', null);   -- periodo de transición
  end if;
  if f.bloqueado_hasta is not null and f.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'El firmante ' || f.full_name || ' está bloqueado temporalmente por demasiados intentos fallidos. Pide al administrador que lo desbloquee.');
  end if;
  select * into u from public.firmante_fallos where firmante_id = p_firmante and user_id = me;
  if found and u.bloqueado_hasta is not null and u.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'Demasiados intentos fallidos. Prueba de nuevo en unos minutos.');
  end if;
  if crypt(coalesce(p_pin, ''), h) <> h then
    insert into public.firmante_fallos (firmante_id, user_id, fallos) values (p_firmante, me, 1)
      on conflict (firmante_id, user_id) do update set fallos = case when firmante_fallos.bloqueado_hasta is not null and firmante_fallos.bloqueado_hasta <= now() then 1 else firmante_fallos.fallos + 1 end
      returning * into u;
    if u.fallos >= 5 then
      update public.firmante_fallos set fallos = 0, bloqueado_hasta = now() + interval '15 minutes' where firmante_id = p_firmante and user_id = me;
      update public.firmantes set fallos = fallos + 1 where id = p_firmante returning fallos into f.fallos;
      if f.fallos >= 5 then update public.firmantes set fallos = 0, bloqueado_hasta = now() + interval '60 minutes' where id = p_firmante; end if;
      return jsonb_build_object('ok', false, 'bloqueado', true, 'error', 'PIN incorrecto. Bloqueado 15 minutos.');
    end if;
    return jsonb_build_object('ok', false, 'error', 'PIN incorrecto. Te quedan ' || (5 - u.fallos) || ' intento(s).');
  end if;
  delete from public.firmante_fallos where firmante_id = p_firmante and user_id = me;
  update public.firmantes set fallos = 0 where id = p_firmante;
  delete from public.firma_tokens where expires_at < now() - interval '1 day';
  insert into public.firma_tokens (firmante_id, permit_id, expires_at)
    values (p_firmante, p_permit, now() + interval '2 minutes') returning id into tk;
  return jsonb_build_object('ok', true, 'token', tk);
end $$;
-- nota: el contador global suma 1 por cada bloqueo de 15 min de cualquier usuario (5 bloqueos -> 60 min)

create or replace function public.firmante_desbloquear(p_firmante uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_active() and public.my_role() = 'admin') then raise exception 'Solo el administrador'; end if;
  update public.firmantes set fallos = 0, bloqueado_hasta = null where id = p_firmante;
  delete from public.firmante_fallos where firmante_id = p_firmante;
end $$;

revoke all on function public.verificar_pin(uuid, uuid, text), public.firmante_desbloquear(uuid) from public, anon;
grant execute on function public.verificar_pin(uuid, uuid, text), public.firmante_desbloquear(uuid) to authenticated;

-- 4) Las firmas nuevas (solicitante, operarios, firmante, cierre) deben existir en el almacén
create or replace function public.permits_firmas() returns trigger
language plpgsql security definer set search_path = public as $$
declare pth text; olds text[] := '{}'; x jsonb;
begin
  if auth.uid() is null and current_user in ('postgres','supabase_admin') then return new; end if;
  if tg_op = 'UPDATE' then
    olds := array_remove(array[old.req_sig, old.unlock_sig], null);
    for x in select * from jsonb_array_elements(coalesce(old.participants, '[]'::jsonb)) loop
      olds := olds || array_remove(array[x->>'in_sig', x->>'out_sig'], null);
    end loop;
  end if;
  for pth in
    select p from unnest(array[new.req_sig, new.unlock_sig, new.sign_path]
      || array(select v from jsonb_array_elements(coalesce(new.participants, '[]'::jsonb)) e, unnest(array[e->>'in_sig', e->>'out_sig']) v)) p
    where p is not null and p <> ''
  loop
    if pth = any (olds) then continue; end if;
    if pth not like 'firmas/%' or not exists (select 1 from storage.objects where bucket_id = 'fotos' and name = pth) then
      raise exception 'Firma no válida: el archivo de la firma no existe';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists aab_permits_firmas on public.permits;
create trigger aab_permits_firmas before insert or update on public.permits
  for each row execute function public.permits_firmas();
revoke all on function public.permits_firmas() from public, anon;

-- 5) Participantes: tolera partes antiguos sin id o con left_at vacío
create or replace function public.permits_people() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb;
begin
  if auth.uid() is null and current_user in ('postgres','supabase_admin') then return new; end if;
  if tg_op <> 'UPDATE' then return new; end if;
  for o in select * from jsonb_array_elements(coalesce(old.participants,'[]'::jsonb)) loop
    if o->>'id' is null then continue; end if;
    select e into n from jsonb_array_elements(coalesce(new.participants,'[]'::jsonb)) e where e->>'id' = o->>'id' limit 1;
    if n is null then
      raise exception 'No se puede quitar a % del parte (otra persona lo ha modificado: recarga)', o->>'name';
    end if;
    if nullif(o->>'left_at','') is not null and nullif(n->>'left_at','') is null then
      raise exception 'No se puede reabrir la salida de %', o->>'name';
    end if;
    if nullif(o->>'joined_at','') is not null and nullif(n->>'joined_at','') is null then
      raise exception 'No se puede anular la incorporación de %', o->>'name';
    end if;
  end loop;
  return new;
end $$;

-- 6) Las tablas/funciones que se creen en el futuro no darán permisos a anónimos
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;
