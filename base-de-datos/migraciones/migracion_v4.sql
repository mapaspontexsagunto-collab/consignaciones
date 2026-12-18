-- =====================================================================
-- MIGRACION v4 · version 2 (corregida) (ejecutar UNA vez en Supabase > SQL Editor; es repetible)
--  Firma manuscrita (autorizar / validar / cambio de turno) por firmantes
--  con cargo, tipo de consignacion, larga duracion y cambio de turno.
--  Requiere haber ejecutado antes migracion_v3.sql
-- =====================================================================

-- ---------- Firmantes: quien puede firmar a mano ----------
create table if not exists firmantes (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  cargo text not null check (cargo in ('resp_electrico','resp_mecanico','jefe_produccion','encargado_turno')),
  active boolean not null default true
);
alter table firmantes enable row level security;
drop policy if exists firmantes_sel on firmantes;
create policy firmantes_sel on firmantes for select to authenticated using (is_active());
drop policy if exists firmantes_adm on firmantes;
create policy firmantes_adm on firmantes for all to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');
grant select, insert, update, delete on firmantes to authenticated;

-- ---------- Campos nuevos del permiso ----------
alter table permits add column if not exists types text[] not null default '{}';   -- mecanica / electrica / quimica
alter table permits add column if not exists long_term boolean not null default false;
alter table permits add column if not exists shifts jsonb not null default '[]';
alter table permits add column if not exists sign_id uuid;      -- entrada transitoria (la consume el trigger)
alter table permits add column if not exists sign_path text;    -- entrada transitoria
alter table permits add column if not exists sign_name text;
alter table permits add column if not exists sign_cargo text;
alter table permits add column if not exists auth_cargo text;
alter table permits add column if not exists auth_sig text;
alter table permits add column if not exists auth_via text;
alter table permits add column if not exists close_cargo text;
alter table permits add column if not exists close_sig text;
-- permisos anteriores: tipo segun sus puntos
-- (el relleno de 'types' de permisos antiguos se hace al final, con la regla nueva ya instalada)

-- ---------- Reglas del servidor (sustituyen a las anteriores) ----------
drop function if exists public.permits_guard() cascade;
create function public.permits_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r text := my_role();
  resp boolean;
  need text;
  pn text;
  sg firmantes%rowtype;
  signed boolean := false;
  spath text;
  n_old int; n_new int;
begin
  -- mantenimiento desde el editor SQL / propietario de la base (sin sesion de usuario): sin reglas de negocio
  if auth.uid() is null and current_user in ('postgres', 'supabase_admin') then return new; end if;
  if r is null then raise exception 'Usuario no activo'; end if;
  resp := r in ('responsable','admin');
  select full_name into pn from profiles where id = auth.uid();

  -- firma manuscrita de un firmante de la lista (valida con cargo aunque la cuenta sea la compartida)
  if new.sign_id is not null then
    select * into sg from firmantes where id = new.sign_id and active;
    if not found then raise exception 'Firmante no valido'; end if;
    if coalesce(new.sign_path, '') not like 'firmas/%' then raise exception 'Falta la firma manuscrita'; end if;
    signed := true; spath := new.sign_path;
  end if;
  new.sign_id := null; new.sign_path := null;
  new.sign_name := case when signed then sg.full_name end;
  new.sign_cargo := case when signed then sg.cargo end;

  if tg_op = 'INSERT' then
    new.status := 'solicitada';
    new.requested_by := auth.uid(); new.requested_at := now();
    if coalesce(trim(new.requested_name), '') = '' then
      raise exception 'Indica el nombre del tecnico';
    end if;
    if new.requested_kind not in ('interno','externo') then
      raise exception 'Indica si el tecnico es interno o externo';
    end if;
    if coalesce(jsonb_array_length(new.points), 0) = 0 then
      raise exception 'No hay puntos de aislamiento definidos';
    end if;
    if new.authorizer_id is not null then
      select full_name into new.authorizer_name from profiles
        where id = new.authorizer_id and active and role in ('responsable','admin');
      if new.authorizer_name is null then raise exception 'Elige un responsable valido'; end if;
    else
      new.authorizer_name := 'Sin asignar (firma en planta)';
    end if;
    if coalesce(array_length(new.types, 1), 0) = 0 then raise exception 'Indica el tipo de consignacion'; end if;
    new.shifts := '[]'::jsonb;
    new.auth_cargo := null; new.auth_sig := null; new.auth_via := null;
    new.close_cargo := null; new.close_sig := null;
    new.sign_name := null; new.sign_cargo := null;
    new.auth_by := null; new.auth_name := null; new.auth_at := null;
    new.locked_at := null; new.locked_name := null; new.unlock_req_at := null;
    new.closed_at := null; new.closed_name := null; new.reject_reason := null;
    new.updated_at := now();
    return new;
  end if;

  -- UPDATE
  if old.status in ('cerrada','rechazada','cancelada') then
    raise exception 'El permiso ya esta cerrado';
  end if;

  -- campos inmutables
  new.machine_id := old.machine_id; new.machine_name := old.machine_name; new.scope := old.scope;
  new.description := old.description;
  new.requested_by := old.requested_by; new.requested_name := old.requested_name;
  new.requested_kind := old.requested_kind; new.requested_company := old.requested_company;
  new.requested_at := old.requested_at;
  new.authorizer_id := old.authorizer_id; new.authorizer_name := old.authorizer_name;
  new.auth_by := old.auth_by; new.auth_name := old.auth_name; new.auth_at := old.auth_at;
  new.locked_at := old.locked_at; new.locked_name := old.locked_name;
  new.unlock_req_at := old.unlock_req_at;
  new.closed_at := old.closed_at; new.closed_name := old.closed_name;
  new.types := old.types; new.long_term := old.long_term;
  new.auth_cargo := old.auth_cargo; new.auth_sig := old.auth_sig; new.auth_via := old.auth_via;
  new.close_cargo := old.close_cargo; new.close_sig := old.close_sig;

  -- cambios de turno: solo se pueden AÑADIR con permiso consignado y con firma del encargado
  n_old := jsonb_array_length(coalesce(old.shifts, '[]'::jsonb));
  n_new := jsonb_array_length(coalesce(new.shifts, '[]'::jsonb));
  if new.shifts is distinct from old.shifts then
    if old.status <> 'consignada' or new.status <> 'consignada' then raise exception 'Cambio de turno solo con el permiso consignado'; end if;
    if n_new <> n_old + 1 or not (new.shifts @> old.shifts) then raise exception 'Cambio de turno no valido'; end if;
    if not signed then raise exception 'El cambio de turno necesita el V.B. firmado'; end if;
    new.shifts := jsonb_set(new.shifts, array[(n_new - 1)::text],
      (new.shifts->(n_new - 1)) || jsonb_build_object('vb_name', sg.full_name, 'vb_cargo', sg.cargo, 'vb_sig', spath, 'at', now()));
  end if;
  if new.status = old.status then new.reject_reason := old.reject_reason; end if;

  -- los puntos del permiso no se pueden cambiar (solo sus marcas)
  if (select coalesce(jsonb_agg(x->>'id' order by x->>'id'), '[]'::jsonb) from jsonb_array_elements(new.points) x)
     is distinct from
     (select coalesce(jsonb_agg(x->>'id' order by x->>'id'), '[]'::jsonb) from jsonb_array_elements(old.points) x) then
    raise exception 'No se pueden cambiar los puntos del permiso';
  end if;

  if new.status <> old.status then
    need := case
      when old.status = 'solicitada' and new.status in ('autorizada','rechazada') then 'R'
      when old.status = 'solicitada' and new.status = 'cancelada' then 'O'
      when old.status = 'autorizada' and new.status in ('consignada','cancelada') then 'O'
      when old.status = 'consignada' and new.status = 'por_validar' then 'O'
      when old.status = 'por_validar' and new.status in ('cerrada','consignada') then 'R'
      else null end;
    if need is null then
      raise exception 'Cambio de estado no permitido (% -> %)', old.status, new.status;
    end if;
    if need = 'R' and not resp and not signed then
      raise exception 'Solo un responsable (o un encargado con su firma) puede autorizar, validar o rechazar';
    end if;

    if new.status = 'autorizada' then
      new.auth_by := auth.uid(); new.auth_at := now();
      if signed then new.auth_name := sg.full_name; new.auth_cargo := sg.cargo; new.auth_sig := spath; new.auth_via := 'firma';
      else new.auth_name := pn; new.auth_via := 'cuenta'; end if;

    elsif new.status = 'consignada' and old.status = 'autorizada' then
      if jsonb_array_length(new.participants) = 0
         or exists (select 1 from jsonb_array_elements(new.participants) x
                    where coalesce(trim(x->>'lock_ref'), '') = '') then
        raise exception 'Cada persona debe indicar su n de candado';
      end if;
      if exists (select 1 from jsonb_array_elements(new.points) pt
                 where not exists (select 1 from permit_photos f
                                   where f.permit_id = old.id and f.kind = 'consignacion'
                                     and f.point_id = pt->>'id')) then
        raise exception 'Falta la foto de consignacion de algun punto';
      end if;
      new.locked_at := now();
      select string_agg(x->>'name', ', ') into new.locked_name from jsonb_array_elements(new.participants) x;

    elsif new.status = 'consignada' and old.status = 'por_validar' then
      new.unlock_req_at := null;   -- el responsable rechazo la desconsignacion

    elsif new.status = 'por_validar' then
      if exists (select 1 from jsonb_array_elements(new.participants) x
                 where coalesce(x->>'left_at', '') = '') then
        raise exception 'Todas las personas deben retirar su candado';
      end if;
      if exists (select 1 from jsonb_array_elements(new.points) pt
                 where not exists (select 1 from permit_photos f
                                   where f.permit_id = old.id and f.kind = 'desconsignacion'
                                     and f.point_id = pt->>'id')) then
        raise exception 'Falta la foto de desconsignacion de algun punto';
      end if;
      new.unlock_req_at := now();

    elsif new.status = 'cerrada' then
      new.closed_at := now();
      if signed then new.closed_name := sg.full_name; new.close_cargo := sg.cargo; new.close_sig := spath;
      else new.closed_name := pn; end if;
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_permits_guard on permits;
create trigger trg_permits_guard before insert or update on permits
  for each row execute function public.permits_guard();

drop function if exists public.permits_log() cascade;
create function public.permits_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare pn text;
begin
  select full_name into pn from profiles where id = auth.uid();
  if new.sign_name is not null then pn := new.sign_name || ' (firma · ' || case new.sign_cargo when 'resp_electrico' then 'Responsable eléctrico' when 'resp_mecanico' then 'Responsable mecánico' when 'jefe_produccion' then 'Jefe de Producción' else 'Encargado de turno' end || ')'; end if;
  if tg_op = 'INSERT' then
    insert into permit_events(permit_id, by_id, by_name, from_status, to_status, note)
    values (new.id, auth.uid(), pn, null, new.status, new.last_note);
  elsif new.status <> old.status
        or (new.last_note is distinct from old.last_note and coalesce(new.last_note, '') <> '') then
    insert into permit_events(permit_id, by_id, by_name, from_status, to_status, note)
    values (new.id, auth.uid(), pn,
            case when new.status <> old.status then old.status end,
            case when new.status <> old.status then new.status end,
            new.last_note);
  end if;
  return new;
end $$;

drop trigger if exists trg_permits_log on permits;
create trigger trg_permits_log after insert or update on permits
  for each row execute function public.permits_log();

-- ---------- Relleno final: tipo de los permisos anteriores (segun sus puntos) ----------
update permits set types = array(select distinct case when x->>'energy' = 'electrica' then 'electrica' else 'mecanica' end
                                  from jsonb_array_elements(points) x)
 where coalesce(array_length(types, 1), 0) = 0;
