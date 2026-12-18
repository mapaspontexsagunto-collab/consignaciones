-- =====================================================================
-- CONSIGNACIONES (LOTO) - Esquema v2 para Supabase
-- Ejecutar completo en: Supabase > SQL Editor
--
-- ¿Ya ejecutaste una version anterior? Descomenta y ejecuta ANTES este bloque
-- (borra los datos de prueba anteriores):
--   drop table if exists permit_events, permit_photos, permits, isolation_points,
--     equipments, zones, machines, machine_panels, panels, people cascade;
--   drop view if exists responsables_pub;
--
-- Despues:
--  1) Authentication > Providers > Email: activar (desactiva "Confirm email").
--  2) Crea tu usuario desde gestion.html > "Crear cuenta"... o desde
--     Authentication > Users, y hazlo administrador:
--       update profiles set role='admin', active=true where email='TU_CORREO';
--  3) Crea la CUENTA COMPARTIDA DE TECNICOS (Authentication > Users > Add user,
--     p. ej. correo tecnicos@planta.local y como contraseña el CODIGO DE ACCESO
--     que daras a los tecnicos). Despues:
--       update profiles set role='tecnico', active=true, full_name='Tecnicos'
--       where email='tecnicos@planta.local';
--     Ese correo va en config.js (EMAIL_TECNICOS). Los tecnicos no tienen usuario
--     propio: eligen su nombre de una lista y el responsable valida.
--  4) Pega Project URL y anon key en config.js.
--
-- Roles: admin (todo) · responsable (autoriza y valida) · tecnico (cuenta compartida)
-- =====================================================================

-- ---------- Perfiles ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  company text,
  role text not null default 'tecnico' check (role in ('admin','responsable','tecnico')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

drop function if exists public.my_role() cascade;
create function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

drop function if exists public.is_active() cascade;
create function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active)
$$;

drop function if exists public.handle_new_user() cascade;
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, company)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.email),
          coalesce(new.raw_user_meta_data->>'company', ''));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- los tecnicos solo ven los nombres de los responsables (no sus correos)
drop view if exists public.responsables_pub;
create view public.responsables_pub as
  select id, full_name from profiles where active and role in ('responsable','admin');
grant select on public.responsables_pub to authenticated;

-- ---------- Personas (lista de tecnicos internos y externos) ----------
create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  kind text not null default 'interno' check (kind in ('interno','externo')),
  company text,
  active boolean not null default true
);

-- ---------- Catalogo: maquina > zona > equipo > puntos ----------
create table if not exists machines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  notes text,
  photo text
);

create table if not exists zones (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references machines(id) on delete cascade,
  name text not null,
  photo text
);

create table if not exists equipments (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references zones(id) on delete cascade,
  name text not null,
  photo text,
  wait_min int,                                -- espera por condensadores/variadores
  verify jsonb not null default '{}'           -- energias marcadas -> forma de verificar
);

create table if not exists isolation_points (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references equipments(id) on delete cascade,
  energy text not null default 'electrica'
    check (energy in ('electrica','neumatica','hidraulica','termica','gravedad','otra')),
  name text not null,
  photo text,                                  -- foto de referencia subida por el admin
  position int default 0
);

-- ---------- Permisos de consignacion ----------
create table if not exists permits (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  machine_id uuid, machine_name text,
  scope jsonb not null default '[]',           -- equipos afectados
  description text not null,
  status text not null default 'solicitada'
    check (status in ('solicitada','autorizada','consignada','por_validar','cerrada','rechazada','cancelada')),
  requested_by uuid,
  requested_name text, requested_kind text, requested_company text,
  requested_at timestamptz default now(),
  authorizer_id uuid, authorizer_name text,
  points jsonb not null default '[]',          -- puntos a consignar (copia en el momento)
  participants jsonb not null default '[]',    -- personas: nombre, tipo, candado, entrada, salida
  checks jsonb not null default '{}',
  auth_by uuid, auth_name text, auth_at timestamptz,
  locked_at timestamptz, locked_name text,
  unlock_req_at timestamptz,
  closed_at timestamptz, closed_name text,
  reject_reason text,
  last_note text,
  updated_at timestamptz not null default now()
);

create table if not exists permit_photos (
  id uuid primary key default gen_random_uuid(),
  permit_id uuid not null references permits(id) on delete cascade,
  kind text not null check (kind in ('consignacion','desconsignacion')),
  point_id text,                               -- punto al que corresponde (consignacion)
  path text not null,
  taken_by uuid default auth.uid(),
  taken_at timestamptz not null default now()
);

create table if not exists permit_events (
  id uuid primary key default gen_random_uuid(),
  permit_id uuid not null references permits(id) on delete cascade,
  at timestamptz not null default now(),
  by_id uuid, by_name text,
  from_status text, to_status text,
  note text
);

-- ---------- Reglas de negocio (se aplican en el servidor) ----------
drop function if exists public.permits_guard() cascade;
create function public.permits_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r text := my_role();
  resp boolean;
  need text;
  pn text;
begin
  if r is null then raise exception 'Usuario no activo'; end if;
  resp := r in ('responsable','admin');
  select full_name into pn from profiles where id = auth.uid();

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
    select full_name into new.authorizer_name from profiles
      where id = new.authorizer_id and active and role in ('responsable','admin');
    if new.authorizer_name is null then raise exception 'Elige un responsable valido'; end if;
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
    if need = 'R' and not resp then
      raise exception 'Solo un responsable puede autorizar, validar o rechazar';
    end if;

    if new.status = 'autorizada' then
      new.auth_by := auth.uid(); new.auth_name := pn; new.auth_at := now();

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
      new.closed_at := now(); new.closed_name := pn;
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

-- el historico no se puede borrar ni editar
drop function if exists public.no_modify() cascade;
create function public.no_modify() returns trigger
language plpgsql as $$ begin raise exception 'Registro de historico: no modificable'; end $$;

drop trigger if exists trg_photos_nomod on permit_photos;
create trigger trg_photos_nomod before update or delete on permit_photos
  for each row execute function public.no_modify();
drop trigger if exists trg_events_nomod on permit_events;
create trigger trg_events_nomod before update or delete on permit_events
  for each row execute function public.no_modify();

-- ---------- Seguridad por filas (RLS) ----------
alter table profiles          enable row level security;
alter table people            enable row level security;
alter table machines          enable row level security;
alter table zones             enable row level security;
alter table equipments        enable row level security;
alter table isolation_points  enable row level security;
alter table permits           enable row level security;
alter table permit_photos     enable row level security;
alter table permit_events     enable row level security;

-- perfiles: cada uno ve el suyo; admin y responsables ven todos; solo admin modifica
drop policy if exists p_sel on profiles;
create policy p_sel on profiles for select to authenticated
  using (id = auth.uid() or my_role() in ('admin','responsable'));
drop policy if exists p_upd on profiles;
create policy p_upd on profiles for update to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');

-- catalogo y personas: lectura para activos, escritura solo admin
do $$
declare t text;
begin
  foreach t in array array['people','machines','zones','equipments','isolation_points'] loop
    execute format('drop policy if exists %I_sel on %I', t, t);
    execute format('create policy %I_sel on %I for select to authenticated using (is_active())', t, t);
    execute format('drop policy if exists %I_adm on %I', t, t);
    execute format('create policy %I_adm on %I for all to authenticated using (my_role()=''admin'') with check (my_role()=''admin'')', t, t);
  end loop;
end $$;

-- permisos: cualquiera activo (cuenta compartida de tecnicos incluida); las reglas las pone el trigger
drop policy if exists permits_sel on permits;
create policy permits_sel on permits for select to authenticated using (is_active());
drop policy if exists permits_ins on permits;
create policy permits_ins on permits for insert to authenticated with check (is_active());
drop policy if exists permits_upd on permits;
create policy permits_upd on permits for update to authenticated using (is_active());

drop policy if exists photos_sel on permit_photos;
create policy photos_sel on permit_photos for select to authenticated using (is_active());
drop policy if exists photos_ins on permit_photos;
create policy photos_ins on permit_photos for insert to authenticated
  with check (is_active() and taken_by = auth.uid());

drop policy if exists events_sel on permit_events;
create policy events_sel on permit_events for select to authenticated using (is_active());

-- ---------- Almacen de fotos ----------
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
  on conflict (id) do nothing;

drop policy if exists fotos_sel on storage.objects;
create policy fotos_sel on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.is_active());
drop policy if exists fotos_ins on storage.objects;
create policy fotos_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.is_active());

-- ===== v3: grants, invitaciones y numeracion con año (ver migracion_v3.sql) =====
-- ---------- 1) GRANTs ----------
grant usage on schema public to authenticated;
grant select, update on profiles to authenticated;
grant select, insert, update, delete on people, machines, zones, equipments, isolation_points to authenticated;
grant select, insert, update on permits to authenticated;
grant select, insert on permit_photos to authenticated;
grant select on permit_events to authenticated;

-- ---------- 2) Invitaciones ----------
create table if not exists invitaciones (
  email text primary key,                       -- siempre en minusculas
  full_name text,
  role text not null default 'responsable' check (role in ('admin','responsable')),
  created_at timestamptz not null default now()
);
alter table invitaciones enable row level security;
drop policy if exists inv_adm on invitaciones;
create policy inv_adm on invitaciones for all to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');
grant select, insert, update, delete on invitaciones to authenticated;

create or replace function public.inv_normaliza() returns trigger
language plpgsql as $$ begin new.email := lower(trim(new.email)); return new; end $$;
drop trigger if exists trg_inv_norm on invitaciones;
create trigger trg_inv_norm before insert or update on invitaciones
  for each row execute function public.inv_normaliza();

-- si el usuario ya existe, la invitacion le aplica rol y lo activa al momento
create or replace function public.inv_aplica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = new.role, active = true,
         full_name = coalesce(nullif(new.full_name, ''), full_name)
   where lower(email) = new.email;
  return new;
end $$;
drop trigger if exists trg_inv_aplica on invitaciones;
create trigger trg_inv_aplica after insert or update on invitaciones
  for each row execute function public.inv_aplica();

-- al registrarse: si su correo esta invitado, entra activo y con el rol indicado
drop function if exists public.handle_new_user() cascade;
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv invitaciones%rowtype;
begin
  select * into inv from invitaciones where email = lower(new.email);
  insert into profiles (id, email, full_name, company, role, active)
  values (new.id, new.email,
          coalesce(nullif(inv.full_name, ''), new.raw_user_meta_data->>'full_name', new.email),
          coalesce(new.raw_user_meta_data->>'company', ''),
          coalesce(inv.role, 'tecnico'),
          inv.email is not null);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 3) Numeracion C-00001/26 ----------
create table if not exists contadores (year int primary key, n int not null default 0);
alter table contadores enable row level security;          -- sin politicas: solo lo usa el trigger
alter table permits add column if not exists year int;
alter table permits add column if not exists code text;

create or replace function public.permits_code() returns trigger
language plpgsql security definer set search_path = public as $$
declare y int; cnt int;
begin
  if tg_op = 'INSERT' then
    y := extract(year from (now() at time zone 'Europe/Madrid'))::int;
    insert into contadores(year, n) values (y, 1)
      on conflict (year) do update set n = contadores.n + 1 returning contadores.n into cnt;
    new.year := y;
    new.code := 'C-' || lpad(cnt::text, 5, '0') || '/' || lpad((y % 100)::text, 2, '0');
  else
    new.year := old.year; new.code := old.code;           -- inmutables
  end if;
  return new;
end $$;
drop trigger if exists trg_permits_code on permits;
create trigger trg_permits_code before insert or update on permits
  for each row execute function public.permits_code();

-- renumera las consignaciones que ya existian (por año de solicitud y orden)
alter table permits disable trigger user;
do $$
declare r record; k int := 0;
begin
  for r in select id, extract(year from (requested_at at time zone 'Europe/Madrid'))::int as yy
           from permits where code is null order by 2, seq loop
    select coalesce(max(n), 0) into k from contadores where year = r.yy;
    k := k + 1;
    insert into contadores(year, n) values (r.yy, k) on conflict (year) do update set n = k;
    update permits set year = r.yy,
      code = 'C-' || lpad(k::text, 5, '0') || '/' || lpad((r.yy % 100)::text, 2, '0')
    where id = r.id;
  end loop;
end $$;
alter table permits enable trigger user;

create unique index if not exists permits_code_uq on permits(code);

-- ===== v4: firma manuscrita, firmantes, tipo, larga duración y cambio de turno =====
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

-- ===== v5: fichas de maquina (ver migracion_v5.sql) =====
create table if not exists fichas (
  machine_id uuid primary key references machines(id) on delete cascade,
  data jsonb not null default '{}',
  status text not null default 'borrador' check (status in ('borrador','completa')),
  edition int not null default 1,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table fichas enable row level security;
drop policy if exists fichas_sel on fichas;
create policy fichas_sel on fichas for select to authenticated using (is_active());
drop policy if exists fichas_adm on fichas;
create policy fichas_adm on fichas for all to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');
grant select, insert, update, delete on fichas to authenticated;

create or replace function public.fichas_touch() returns trigger
language plpgsql as $$
begin new.updated_at := now(); new.updated_by := coalesce(auth.uid(), new.updated_by); return new; end $$;
drop trigger if exists trg_fichas_touch on fichas;
create trigger trg_fichas_touch before insert or update on fichas
  for each row execute function public.fichas_touch();
