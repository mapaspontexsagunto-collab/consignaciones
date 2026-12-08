-- =====================================================================
-- MIGRACION v3 (ejecutar UNA vez en Supabase > SQL Editor; es repetible)
--  1) Permisos (GRANT) al rol authenticated
--  2) Invitaciones: el admin da de alta a responsables por correo
--  3) Numero de consignacion con año: C-00001/26 (contador por año)
-- =====================================================================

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
